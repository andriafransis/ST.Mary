import { useState, useEffect, useRef } from 'react';
import { PersonNameSearch, ChildrenMatchSuggest } from '../ParentMatchSuggest';
import RoleLabelsManager from './RoleLabelsManager';
import { useRoleLabels, getRoleOptions, selectValueFor } from '../../lib/roleLabels';
import ExtraAssignmentsEditor from './ExtraAssignmentsEditor';
import { supabase } from '../../lib/supabase';
import {
  DEACON_RANKS,
  SERVANT_ROLES,
  detectGuardianType,
  splitList,
  buildServiceHierarchy,
  getClassesForServiceHelper,
  normalizeDeaconRank
} from '../../utils/churchHierarchy';

const ARABIC_SINGLE_WORD_REGEX = /^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+$/;

function hasAnySpace(val = '') {
  return /\s/.test(String(val || ''));
}

function isPureArabicNoSpace(val = '') {
  const cleaned = String(val || '');
  if (!cleaned) return false;
  if (/[A-Za-z]/.test(cleaned)) return false;
  if (/\s/.test(cleaned)) return false;
  return ARABIC_SINGLE_WORD_REGEX.test(cleaned);
}

function sanitizeArabicNoSpace(val = '') {
  return String(val || '').replace(/[A-Za-z]/g, '').replace(/\s+/g, '');
}

/**
 * تنظيف اسم المستخدم والسماح بحروف (إنجليزي/عربي) وأرقام ورموز (_ . -) بدون مسافات
 */
function sanitizeUsernameValue(raw = '') {
  return String(raw || '')
    .replace(/\s+/g, '')
    .replace(/[^\p{L}\p{N}_.-]/gu, '');
}

function buildUsernameSuggestions(baseRaw = '') {
  const base = sanitizeUsernameValue(baseRaw).replace(/[_.-]+$/g, '') || 'user';
  return [
    `${base}_1`,
    `${base}.2`,
    `${base}_2026`
  ];
}

import { submitJoinRequest, usernameInPendingRequests, phoneAlreadyRegistered, PHONE_TAKEN_MSG } from '../../lib/joinRequests';

async function checkUsernameDuplicateInDb(rawUsername, excludeId = null) {
  const clean = sanitizeUsernameValue(rawUsername).trim();
  const normalized = clean.toLowerCase();

  if (!clean || clean.length < 3) {
    return {
      status: 'short',
      message: 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل بدون مسافات.',
      suggestions: []
    };
  }

  if (!supabase || typeof supabase.from !== 'function') {
    return { status: 'ok', message: '', suggestions: [] };
  }

  let query = supabase
    .from('church_users')
    .select('id, username')
    .ilike('username', normalized)
    .limit(5);

  if (excludeId) {
    query = query.neq('id', excludeId);
  }

  const { data, error } = await query;

  if (error) {
    return {
      status: 'error',
      message: 'تعذر التحقق من تكرار اسم المستخدم حالياً.',
      suggestions: []
    };
  }

  const matched = (Array.isArray(data)
    ? data.find((row) => String(row.username || '').trim().toLowerCase() === normalized)
    : null) || ((await usernameInPendingRequests(normalized)) ? { username: normalized } : null);

  if (matched) {
    return {
      status: 'taken',
      message: `اسم المستخدم (${clean}) مستخدم بالفعل؛ يرجى اختيار اسم آخر أو إضافة حروف/أرقام/رموز.`,
      suggestions: buildUsernameSuggestions(clean)
    };
  }

  return {
    status: 'ok',
    message: 'اسم المستخدم متاح.',
    suggestions: []
  };
}

function parseDobParts(dobStr = '') {
  if (!dobStr) return { day: '', month: '', year: '' };
  const parts = String(dobStr).split('-');
  if (parts.length === 3) {
    return {
      year: parts[0] || '',
      month: parts[1] ? String(Number(parts[1])) : '',
      day: parts[2] ? String(Number(parts[2])) : ''
    };
  }
  return { day: '', month: '', year: '' };
}

function buildIsoDob(day, month, year) {
  if (!year || !month || !day) return null;
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatStreetLabel(rawStreet = '') {
  const s = String(rawStreet || '').trim();
  if (!s) return '';
  return /^شارع\s/i.test(s) ? s : `شارع ${s}`;
}

function formatAreaLabel(rawArea = '') {
  const a = String(rawArea || '').trim();
  if (!a) return '';
  return /^منطقة\s/i.test(a) ? a : `منطقة ${a}`;
}

function composeLinkedZoneLabel(streetName = '', sector = '') {
  const areaLbl = formatAreaLabel(sector);
  const streetLbl = formatStreetLabel(streetName);
  return [areaLbl, streetLbl].filter(Boolean).join(' - ');
}

function composeFullAddress({ streetName, sector, buildingNo, floorNo, apartmentNo, addressNotes, rawAddress }) {
  const manual = String(rawAddress || '').trim();
  const zoneLabel = composeLinkedZoneLabel(streetName, sector);
  const pieces = [];

  if (zoneLabel) pieces.push(zoneLabel);
  if (String(buildingNo || '').trim()) pieces.push(`عمارة ${String(buildingNo).trim()}`);
  if (String(floorNo || '').trim()) pieces.push(`دور ${String(floorNo).trim()}`);
  if (String(apartmentNo || '').trim()) pieces.push(`شقة ${String(apartmentNo).trim()}`);
  if (String(addressNotes || '').trim()) pieces.push(String(addressNotes).trim());

  const structured = pieces.join(' - ');
  // نشيل أي أقواس عنوان مفصّل اتضافت في حفظ سابق (عشان العنوان ما يتكررش كل مرة)
  const base = manual.replace(/\s*\(\s*منطقة[\s\S]*$/, '').trim();
  if (!base) return structured;
  if (!structured) return base;
  return `${base} (${structured})`;
}

async function resolveOrCreateStreetId({ streetName, sector }) {
  const cleanStreet = String(streetName || '').trim();
  const cleanArea = String(sector || '').trim();
  if (!cleanStreet && !cleanArea) return null;
  if (!supabase || typeof supabase.from !== 'function') return null;

  try {
    const formattedStreet = formatStreetLabel(cleanStreet) || formatAreaLabel(cleanArea);
    const formattedArea = formatAreaLabel(cleanArea) || 'منطقة عامة';

    const { data: existingRows } = await supabase
      .from('visitation_streets')
      .select('id, street_name, area_name')
      .ilike('street_name', formattedStreet)
      .limit(5);

    if (Array.isArray(existingRows) && existingRows.length > 0) {
      const exactAreaMatch = existingRows.find(
        r => String(r.area_name || '').trim().toLowerCase() === formattedArea.toLowerCase()
      );
      return (exactAreaMatch || existingRows[0]).id;
    }

    const { data: inserted } = await supabase
      .from('visitation_streets')
      .insert([{
        area_name: formattedArea,
        street_name: formattedStreet,
        sort_order: 0
      }])
      .select('id')
      .single();

    return inserted?.id || null;
  } catch {
    return null;
  }
}

const MARITAL_CHOICES = ['أعزب', 'متزوج', 'مطلق', 'أرمل'];
const EMPLOYMENT_CHOICES = ['يعمل', 'لا يعمل', 'طالب', 'متقاعد'];
const normalizeMarital = (v) => {
  const t = String(v || '').trim();
  if (!t || t === 'single') return 'أعزب';
  if (t === 'married' || t === 'متزوجة' || t === 'متزوجه') return 'متزوج';
  return t;
};

export default function UserFormModal({
  isEditing = false,
  isVisitorMode = false,
  formData,
  setFormData,
  priestsList = [],
  parentsWorkersList = [],
  availableServantServices = [],
  effectiveGroups = [],
  services = [],
  deaconRanksTable = [],
  onClose,
  onSubmit,
  onVisitorSuccess,
  canManageRoleLabels = false,
  allUsers = [],
  onRefresh
}) {
  const searchPool = (Array.isArray(allUsers) && allUsers.length ? allUsers : parentsWorkersList) || [];
  const roleLabelsCfg = useRoleLabels();
  const [showRoleLabels, setShowRoleLabels] = useState(false);
  const [submittingVisitor, setSubmittingVisitor] = useState(false);
  const [visitorStatus, setVisitorStatus] = useState({ type: '', msg: '' });
  const [nameError, setNameError] = useState('');

  // حالة فحص تكرار اسم المستخدم
  const [usernameCheck, setUsernameCheck] = useState({
    status: 'idle', // 'idle' | 'checking' | 'ok' | 'taken' | 'short' | 'error'
    message: '',
    suggestions: []
  });
  const checkSeqRef = useRef(0);

  const initialDob = parseDobParts(formData.dob);
  const [dobDay, setDobDay] = useState(initialDob.day);
  const [dobMonth, setDobMonth] = useState(initialDob.month);
  const [dobYear, setDobYear] = useState(initialDob.year);

  // استرجاع اسم الشارع/المنطقة عند فتح بيانات محفوظة (كانت بتختفي بعد الحفظ)
  const hydratedRef = useRef('');
  useEffect(() => {
    const key = String(formData?.id || formData?.street_id || '');
    if (!isEditing || hydratedRef.current === key) return;
    hydratedRef.current = key;
    const perms = formData?.permissions || {};
    const patch = {};
    if (!formData.street_name && perms.street_name) patch.street_name = perms.street_name;
    if (!formData.sector && perms.area_name) patch.sector = perms.area_name;
    const sid = formData.street_id || perms.street_id;
    const apply = (extra) => {
      const merged = { ...patch, ...extra };
      if (Object.keys(merged).length) setFormData(prev => ({ ...prev, ...merged }));
    };
    if ((!formData.street_name && !patch.street_name) && sid && supabase?.from) {
      supabase.from('visitation_streets').select('street_name, area_name').eq('id', sid).maybeSingle()
        .then(({ data }) => {
          const extra = {};
          if (data?.street_name) extra.street_name = data.street_name;
          if (data?.area_name && !formData.sector && !patch.sector) extra.sector = data.area_name;
          if (!formData.street_id && sid) extra.street_id = sid;
          apply(extra);
        })
        .catch(() => apply({}));
    } else {
      apply({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, formData?.id, formData?.street_id]);

  useEffect(() => {
    setVisitorStatus({ type: '', msg: '' });
    setNameError('');
    setUsernameCheck({ status: 'idle', message: '', suggestions: [] });
  }, [isVisitorMode, isEditing]);

  useEffect(() => {
    const parsed = parseDobParts(formData.dob);
    if (parsed.day !== dobDay) setDobDay(parsed.day);
    if (parsed.month !== dobMonth) setDobMonth(parsed.month);
    if (parsed.year !== dobYear) setDobYear(parsed.year);
  }, [formData.dob]);

  // فحص تلقائي فوري (debounced) عند تغيير اسم المستخدم
  useEffect(() => {
    const cleanUser = sanitizeUsernameValue(formData.username || '');
    if (!cleanUser) {
      setUsernameCheck({ status: 'idle', message: '', suggestions: [] });
      return;
    }
    if (cleanUser.length < 3) {
      setUsernameCheck({
        status: 'short',
        message: 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل بدون مسافات.',
        suggestions: []
      });
      return;
    }

    const seq = ++checkSeqRef.current;
    setUsernameCheck((prev) => ({
      ...prev,
      status: 'checking',
      message: 'جاري التحقق من عدم تكرار اسم المستخدم...'
    }));

    const timer = setTimeout(async () => {
      const res = await checkUsernameDuplicateInDb(cleanUser, isEditing ? formData.id : null);
      if (seq === checkSeqRef.current) {
        setUsernameCheck(res);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [formData.username, formData.id, isEditing]);

  const handleUsernameInputChange = (rawVal) => {
    const cleaned = sanitizeUsernameValue(rawVal);
    if (nameError) setNameError('');
    setFormData({ ...formData, username: cleaned });
  };

  const handleApplySuggestion = (suggestedName) => {
    const cleaned = sanitizeUsernameValue(suggestedName);
    setFormData({ ...formData, username: cleaned });
  };

  const handleDobPartChange = (nextDay, nextMonth, nextYear) => {
    setDobDay(nextDay);
    setDobMonth(nextMonth);
    setDobYear(nextYear);
    const iso = buildIsoDob(nextDay, nextMonth, nextYear);
    setFormData(prev => ({
      ...prev,
      dob: iso || ''
    }));
  };

  const effectiveRole = formData.role || 'member';
  const isObserverVisitor = Boolean(formData.is_site_observer) || effectiveRole === 'site_visitor';
  const isServantRoleSelected = !isObserverVisitor && SERVANT_ROLES.includes(effectiveRole);
  const isParishRole = effectiveRole === 'parish' || effectiveRole === 'parent' || Boolean(formData.is_parish);
  const isMarried = normalizeMarital(formData.marital_status) === 'متزوج';
  const isParentWithChildren =
    !isObserverVisitor &&
    (effectiveRole === 'parent' || (isMarried && Boolean(formData.is_parent_guardian)));

  const engagementMode =
    formData.engagement_mode ||
    (isObserverVisitor || (formData.service_membership_status || 'in_service') === 'not_in_service'
      ? 'not_in_service'
      : (formData.role === 'parish' || formData.role === 'parent'
          ? 'parish_only'
          : (formData.detailed_stage === 'اجتماع الصالة' ? 'hall_meeting' : 'specific_service')));

  const safeParentsList = isVisitorMode ? [] : parentsWorkersList;
  const safePriestsList = isVisitorMode ? [] : priestsList;

  const selectedServantStages = splitList(formData.detailed_stage);
  const selectedServantClasses = splitList(formData.assigned_class);

  const effectiveDeaconRanks = (() => {
    const fromTable = (Array.isArray(deaconRanksTable) ? deaconRanksTable : [])
      .map(row => {
        if (typeof row === 'string') return { value: row, label: row };
        const val = row.rank_name || row.name || row.title || row.value || '';
        const lbl = row.rank_label || row.label || row.rank_name || row.name || val;
        return val ? { value: val, label: lbl } : null;
      })
      .filter(Boolean);

    if (fromTable.length > 0) return fromTable;
    if (Array.isArray(DEACON_RANKS) && DEACON_RANKS.length > 0) return DEACON_RANKS;

    return [
      { value: 'إبصالتس', label: 'إبصالتس' },
      { value: 'أغنسطس', label: 'أغنسطس' },
      { value: 'إيبودياكون', label: 'إيبودياكون' },
      { value: 'دياكون', label: 'دياكون' },
      { value: 'أرشيدياكون', label: 'أرشيدياكون' }
    ];
  })();

  // الخدمات والمراحل بتيجي من اللي الأدمن ضافه في الداتابيز بس (مفيش قوائم جاهزة)
  const allGroupStagesFlat = [...new Set([
    ...(Array.isArray(effectiveGroups) ? effectiveGroups : []).map(g => g.group_name).filter(Boolean),
    ...(Array.isArray(effectiveGroups) ? effectiveGroups : []).flatMap(g => {
      const st = g?.stages;
      if (Array.isArray(st)) return st;
      return String(st || '').split(/[,،]/).map(s => s.trim()).filter(Boolean);
    }),
    ...(Array.isArray(services) ? services : []).map(s => s.stage_name).filter(Boolean)
  ])];

  // خانة "الخدمة" للمخدوم: أسماء الخدمات بس (من غير السنين)، ومعاها القيمة الحالية لو قديمة عشان ما تتمسحش
  const memberServiceOptions = [...new Set([
    ...(Array.isArray(effectiveGroups) ? effectiveGroups : []).map(g => g.group_name).filter(Boolean),
    ...(formData?.detailed_stage && !String(formData.detailed_stage).includes(',') ? [formData.detailed_stage] : [])
  ])];

  const servantServicesList = [...new Set([
    ...(Array.isArray(availableServantServices) ? availableServantServices : []),
    ...allGroupStagesFlat
  ])];

  const handleArabicNameChange = (field, rawValue) => {
    const hadSpace = hasAnySpace(rawValue);
    const hadEnglish = /[A-Za-z]/.test(rawValue);
    const filtered = sanitizeArabicNoSpace(rawValue);

    if (hadSpace) {
      setNameError('لا، في حاجة غلط: ممنوع تدوس مسافة أو تسيب مسافة بعد الاسم؛ الاسم لازم ينتهي بآخر حرف بدون أي مسافة.');
    } else if (hadEnglish) {
      setNameError('لا، في حاجة غلط: الاسم الرباعي لازم يتكتب باللغة العربية فقط بدون حروف إنجليزية.');
    } else {
      setNameError('');
    }

    setFormData({ ...formData, [field]: filtered });
  };

  const validateArabicQuadName = () => {
    const parts = [
      formData.first_name || '',
      formData.second_name || '',
      formData.third_name || '',
      formData.fourth_name || ''
    ];
    if (parts.some(p => !p)) {
      setNameError('لا، في حاجة غلط: يرجى إدخال الاسم الرباعي بالكامل (الأول، الثاني، الثالث، الرابع) باللغة العربية.');
      return false;
    }
    if (parts.some(p => hasAnySpace(p))) {
      setNameError('لا، في حاجة غلط: ممنوع وجود أي مسافة داخل أو بعد أي اسم؛ لازم الاسم يقف عند آخر حرف.');
      return false;
    }
    if (!parts.every(p => isPureArabicNoSpace(p))) {
      setNameError('لا، في حاجة غلط: الاسم الرباعي يجب أن يكون باللغة العربية فقط بدون حروف إنجليزية أو مسافات.');
      return false;
    }
    setNameError('');
    return true;
  };

  const validateUniqueUsernameBeforeSave = async (cleanUser) => {
    if (!cleanUser || cleanUser.length < 3) {
      setNameError('اسم المستخدم يجب أن يكون 3 أحرف على الأقل بدون مسافات.');
      return false;
    }
    if (isVisitorMode && cleanUser.toLowerCase() === 'admin') {
      setNameError('لا يمكن استخدام اسم المستخدم (admin) في طلبات التسجيل.');
      return false;
    }

    const checkRes = await checkUsernameDuplicateInDb(cleanUser, isEditing ? formData.id : null);
    setUsernameCheck(checkRes);

    if (checkRes.status === 'taken') {
      setNameError(checkRes.message);
      return false;
    }
    if (checkRes.status === 'short' || checkRes.status === 'error') {
      setNameError(checkRes.message);
      return false;
    }

    setNameError('');
    return true;
  };

  const validateRequiredStreetAndArea = () => {
    const cleanStreet = String(formData.street_name || '').trim();
    const cleanArea = String(formData.sector || '').trim();

    if (!cleanStreet) {
      setNameError('يرجى كتابة اسم الشارع الأساسي؛ لا يمكن ترك حقل اسم الشارع فارغاً.');
      return false;
    }
    if (!cleanArea) {
      setNameError('يرجى كتابة المنطقة / القطاع الأساسي؛ لا يمكن ترك حقل المنطقة فارغاً.');
      return false;
    }
    setNameError('');
    return true;
  };

  const toggleMultiFieldValue = (fieldName, value) => {
    const current = splitList(formData[fieldName]);
    const next = current.includes(value)
      ? current.filter(x => x !== value)
      : [...current, value];
    setFormData({ ...formData, [fieldName]: next.join(', ') });
  };

  const handleRoleChange = (nextRole, extraPerms = null) => {
    const isObserver = nextRole === 'site_visitor';
    const isServant = SERVANT_ROLES.includes(nextRole);
    const nextGuardianType =
      nextRole === 'parent'
        ? (formData.guardian_type === 'mother' ? 'mother' : 'father')
        : '';

    const nextEngagement = isObserver
      ? 'not_in_service'
      : (nextRole === 'parish' || nextRole === 'parent'
          ? 'parish_only'
          : (formData.engagement_mode === 'hall_meeting' ? 'hall_meeting' : 'specific_service'));

    setFormData({
      ...formData,
      ...(extraPerms ? { permissions: { ...(formData.permissions || {}), ...extraPerms } } : {}),
      role: nextRole,
      is_site_observer: isObserver,
      is_parish: nextRole === 'parish' || nextRole === 'parent' || Boolean(formData.is_parish),
      is_parent_guardian: nextRole === 'parent' ? true : Boolean(formData.is_parent_guardian),
      guardian_type: nextGuardianType,
      family_role:
        nextRole === 'parent'
          ? (nextGuardianType === 'mother' ? 'الأم' : 'الأب')
          : (isObserver ? 'زائر موقع' : formData.family_role),
      engagement_mode: nextEngagement,
      service_membership_status: isObserver ? 'not_in_service' : 'in_service',
      detailed_stage: isObserver
        ? ''
        : (nextEngagement === 'hall_meeting' && !isServant ? 'اجتماع الصالة' : formData.detailed_stage),
      assigned_class: isObserver ? '' : formData.assigned_class
    });
  };

  const handleEngagementModeChange = (nextMode) => {
    const isNotInService = nextMode === 'not_in_service';
    const isHall = nextMode === 'hall_meeting';
    const isParishOnly = nextMode === 'parish_only';

    setFormData({
      ...formData,
      engagement_mode: nextMode,
      service_membership_status: isNotInService ? 'not_in_service' : 'in_service',
      is_site_observer: isNotInService ? true : (formData.role === 'site_visitor'),
      is_parish: isParishOnly ? true : formData.is_parish,
      role: isNotInService && !['servant', 'head_servant', 'vice_head_servant', 'meeting_servant', 'mercy_servant', 'member', 'parent', 'parish'].includes(formData.role)
        ? 'site_visitor'
        : formData.role,
      detailed_stage: isNotInService
        ? ''
        : (isHall && !SERVANT_ROLES.includes(formData.role)
            ? 'اجتماع الصالة'
            : (isParishOnly && !SERVANT_ROLES.includes(formData.role) ? '' : formData.detailed_stage)),
      assigned_class: isNotInService ? '' : formData.assigned_class
    });
  };

  const buildStandardPayload = async (forVisitor = false) => {
    const f1 = sanitizeArabicNoSpace(formData.first_name || '');
    const f2 = sanitizeArabicNoSpace(formData.second_name || '');
    const f3 = sanitizeArabicNoSpace(formData.third_name || '');
    const f4 = sanitizeArabicNoSpace(formData.fourth_name || '');
    const full_name = [f1, f2, f3, f4].filter(Boolean).join(' ');

    const cleanUser = sanitizeUsernameValue(formData.username || '');
    const resolvedEngagement =
      formData.engagement_mode ||
      (Boolean(formData.is_site_observer) || formData.role === 'site_visitor' || (formData.service_membership_status || 'in_service') === 'not_in_service'
        ? 'not_in_service'
        : (formData.role === 'parish' || formData.role === 'parent' ? 'parish_only' : 'specific_service'));

    const observer = resolvedEngagement === 'not_in_service';
    const resolvedRole = observer
      ? 'member'
      : (formData.role === 'parish' ? 'member' : (formData.role || 'member'));

    const marriedFlag = normalizeMarital(formData.marital_status) === 'متزوج';
    const guardianActive = !observer && (formData.role === 'parent' || (marriedFlag && Boolean(formData.is_parent_guardian)));
    const resolvedGuardianType = guardianActive
      ? (formData.guardian_type === 'mother' || formData.gender === 'أنثى' ? 'mother' : 'father')
      : '';

    const inService = !observer;
    const resolvedStage = observer
      ? 'خارج الخدمة / متفرج على الموقع'
      : (resolvedEngagement === 'hall_meeting'
          ? (SERVANT_ROLES.includes(resolvedRole)
              ? (formData.detailed_stage ? `${formData.detailed_stage}, اجتماع الصالة` : 'اجتماع الصالة')
              : 'اجتماع الصالة')
          : (resolvedEngagement === 'parish_only'
              ? (formData.detailed_stage || 'خدمة شعب')
              : (formData.detailed_stage || '')));

    const resolvedClass = inService ? (formData.assigned_class || '') : '';
    const cleanStreetInput = (formData.street_name || '').trim();
    const cleanSectorInput = (formData.sector || '').trim();
    const linkedZoneLabel = composeLinkedZoneLabel(cleanStreetInput, cleanSectorInput);

    const resolvedSector = cleanSectorInput || linkedZoneLabel;
    const resolvedStreetId =
      formData.street_id ||
      (await resolveOrCreateStreetId({ streetName: cleanStreetInput, sector: cleanSectorInput }));

    const cleanBuilding = (formData.building_no || '').trim();
    const cleanFloor = (formData.floor_no || '').trim();
    const cleanApartment = (formData.apartment_no || '').trim();
    const cleanAddressNotes = (formData.address_notes || '').trim();
    const resolvedAddress = composeFullAddress({
      streetName: cleanStreetInput,
      sector: cleanSectorInput,
      buildingNo: cleanBuilding,
      floorNo: cleanFloor,
      apartmentNo: cleanApartment,
      addressNotes: cleanAddressNotes,
      rawAddress: formData.address
    });

    const finalDob = buildIsoDob(dobDay, dobMonth, dobYear) || formData.dob || null;

    return {
      username: cleanUser,
      password: formData.password,
      full_name,
      first_name: f1,
      second_name: f2,
      third_name: f3,
      fourth_name: f4,
      role: resolvedRole,
      requested_role: formData.role || resolvedRole,
      status: forVisitor ? 'pending' : (formData.status || 'active'),
      member_status: observer ? 'site_observer' : (formData.member_status || 'active'),
      marital_status: normalizeMarital(formData.marital_status),
      ...(!forVisitor ? {
        employment_status: formData.employment_status || '',
        has_dependents: Boolean(formData.has_dependents),
        dependents_count: formData.has_dependents ? (Number(formData.dependents_count) || 0) : 0
      } : {}),
      is_parent_guardian: guardianActive,
      is_parish: observer ? false : (formData.role === 'parish' || guardianActive || resolvedEngagement === 'parish_only' || Boolean(formData.is_parish)),
      is_site_observer: observer,
      service_membership_status: observer ? 'not_in_service' : 'in_service',
      gender: formData.gender || 'ذكر',
      guardian_type: resolvedGuardianType,
      family_role: guardianActive
        ? (resolvedGuardianType === 'mother' ? 'الأم' : 'الأب')
        : (marriedFlag ? 'متزوج' : (observer ? 'زائر موقع' : (formData.family_role || 'فرد'))),
      dob: finalDob,
      is_deacon: Boolean(formData.is_deacon),
      deacon_rank: formData.is_deacon ? (formData.deacon_rank || effectiveDeaconRanks[0]?.value || '') : '',
      church_job: formData.church_job || '',
      detailed_stage: resolvedStage,
      service_stage: resolvedStage,
      assigned_class: resolvedClass,
      confession_father_id: forVisitor ? null : (formData.confession_father_id || null),
      parent_id: forVisitor ? null : (formData.parent_id || formData.father_id || null),
      father_id: forVisitor ? null : (formData.father_id || formData.parent_id || null),
      mother_id: forVisitor ? null : (formData.mother_id || null),
      phone: (formData.phone || '').trim(),
      job_title: formData.job_title || '',
      sector: resolvedSector,
      street_id: resolvedStreetId,
      building_no: cleanBuilding || null,
      floor_no: cleanFloor || null,
      apartment_no: cleanApartment || null,
      address_notes: cleanAddressNotes || null,
      address: resolvedAddress,
      permissions: {
        ...(formData.permissions || {}),
        engagement_mode: resolvedEngagement,
        is_site_observer: observer,
        service_membership_status: observer ? 'not_in_service' : 'in_service',
        after_accept_action: observer ? 'click_out_non_member' : 'standard_access',
        view_parent_panel: guardianActive,
        ...(resolvedGuardianType ? { guardian_type: resolvedGuardianType } : {}),
        ...(cleanStreetInput ? { street_name: formatStreetLabel(cleanStreetInput) } : {}),
        ...(cleanSectorInput ? { area_name: formatAreaLabel(cleanSectorInput) } : {}),
        ...(linkedZoneLabel ? { linked_zone_label: linkedZoneLabel } : {}),
        ...(resolvedStreetId ? { street_id: resolvedStreetId } : {}),
        ...(cleanBuilding ? { building_no: cleanBuilding } : {}),
        ...(cleanFloor ? { floor_no: cleanFloor } : {}),
        ...(cleanApartment ? { apartment_no: cleanApartment } : {})
      }
    };
  };

  const handleAdminFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateArabicQuadName()) return;
    const cleanUser = sanitizeUsernameValue(formData.username || '');
    const isUserOk = await validateUniqueUsernameBeforeSave(cleanUser);
    if (!isUserOk) return;
    if (!validateRequiredStreetAndArea()) return;
    const payload = await buildStandardPayload(false);
    if (typeof onSubmit === 'function') {
      onSubmit(e, payload);
    }
  };

  const handleVisitorSubmit = async (e) => {
    e.preventDefault();
    setVisitorStatus({ type: '', msg: '' });

    if (!validateArabicQuadName()) return;
    const cleanUser = sanitizeUsernameValue(formData.username || '');
    const isUserOk = await validateUniqueUsernameBeforeSave(cleanUser);
    if (!isUserOk) {
      return setVisitorStatus({
        type: 'error',
        msg: `اسم المستخدم (${cleanUser}) مستخدم بالفعل أو غير صالح، اختر اسماً مختلفاً.`
      });
    }
    if (!validateRequiredStreetAndArea()) return;

    if ((formData.password || '').length < 3) {
      return setVisitorStatus({ type: 'error', msg: 'كلمة المرور يجب أن تكون 3 أحرف على الأقل.' });
    }
    if (!(formData.phone || '').trim()) {
      return setVisitorStatus({ type: 'error', msg: 'يرجى إدخال رقم الهاتف.' });
    }

    const builtPayload = await buildStandardPayload(true);
    if (!(builtPayload.address || '').trim()) {
      return setVisitorStatus({ type: 'error', msg: 'يرجى كتابة العنوان التفصيلي.' });
    }

    if (await phoneAlreadyRegistered(formData.phone)) {
      return setVisitorStatus({ type: 'error', msg: PHONE_TAKEN_MSG });
    }

    setSubmittingVisitor(true);
    try {
      let { data, error, legacy } = await submitJoinRequest(builtPayload);
      if (legacy) {
        ({ data, error } = await supabase.from('church_users').insert([builtPayload]).select().single());
      }

      if (error) {
        const isDup = error.code === '23505' || /duplicate key|unique/i.test(error.message || '');
        if (isDup) {
          setUsernameCheck({
            status: 'taken',
            message: `اسم الدخول (${cleanUser}) مستخدم بالفعل، اختر اسم دخول آخر.`,
            suggestions: buildUsernameSuggestions(cleanUser)
          });
        }
        return setVisitorStatus({
          type: 'error',
          msg: isDup
            ? 'اسم الدخول مستخدم بالفعل، اختر اسم دخول آخر.'
            : 'حدث خطأ أثناء إرسال طلب التسجيل: ' + error.message
        });
      }

      setVisitorStatus({
        type: 'success',
        msg: 'تم إرسال طلب التسجيل بنجاح ✅ وسيقوم المسؤول بمراجعته وربط الأسرة والخدمة من الداخل.'
      });
      onVisitorSuccess?.(data);
    } finally {
      setSubmittingVisitor(false);
    }
  };

  const daysList = Array.from({ length: 31 }, (_, i) => String(i + 1));
  const monthsList = [
    { v: '1', l: '01 - يناير' },
    { v: '2', l: '02 - فبراير' },
    { v: '3', l: '03 - مارس' },
    { v: '4', l: '04 - أبريل' },
    { v: '5', l: '05 - مايو' },
    { v: '6', l: '06 - يونيو' },
    { v: '7', l: '07 - يوليو' },
    { v: '8', l: '08 - أغسطس' },
    { v: '9', l: '09 - سبتمبر' },
    { v: '10', l: '10 - أكتوبر' },
    { v: '11', l: '11 - نوفمبر' },
    { v: '12', l: '12 - ديسمبر' }
  ];
  const currentYear = new Date().getFullYear();
  const yearsList = Array.from({ length: 110 }, (_, i) => String(currentYear - i));

  const isUsernameTaken = usernameCheck.status === 'taken';

  const [showPass, setShowPass] = useState(false);
  const reqFields = [formData.first_name, formData.second_name, formData.third_name, formData.fourth_name, formData.username, formData.password, formData.phone];
  const reqDone = reqFields.filter(v => String(v || '').trim().length > 0).length;
  const reqPct = Math.round((reqDone / reqFields.length) * 100);
  const vis = isVisitorMode && !isEditing;

  return (
    <div className={`fixed inset-0 bg-black/55 backdrop-blur-sm flex justify-center z-50 ${vis ? 'items-end sm:items-center p-0 sm:p-4' : 'items-center p-4'}`} dir="rtl">
      <div className={`bg-white w-full max-w-xl text-xs font-bold overflow-y-auto text-gray-900 ${vis ? 'reg-sheet rounded-t-3xl sm:rounded-3xl max-h-[96dvh] sm:max-h-[92dvh] p-0' : 'rounded-3xl p-6 space-y-3 max-h-[92dvh]'}`}>
        {vis && (
          <div className="reg-head app-hero bg-linear-to-l from-[#5c1319] via-[#7a1c24] to-[#91212b] text-white px-5 pt-5 pb-4 sticky top-0 z-10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-amber-200">📝 تسجيل حساب جديد</h3>
                <p className="text-[11px] text-white/85 mt-1 font-bold">املأ بياناتك وهيتم مراجعتها من الخدمة. الحقول اللي عليها <span className="text-amber-300">*</span> إجبارية.</p>
              </div>
              {typeof onClose === 'function' && (
                <button type="button" onClick={onClose} aria-label="إغلاق" className="w-9 h-9 shrink-0 rounded-full bg-white/15 hover:bg-white/25 text-white text-lg leading-none cursor-pointer">✕</button>
              )}
            </div>
            <div className="mt-3">
              <div className="flex items-center justify-between text-[10px] font-black text-amber-100 mb-1">
                <span>اكتمال البيانات الأساسية</span><span>{reqDone} من {reqFields.length}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div className="h-full rounded-full bg-linear-to-l from-amber-300 to-amber-500 transition-all duration-300" style={{ width: reqPct + '%' }} />
              </div>
            </div>
          </div>
        )}
        <div className={vis ? "px-5 pt-4 pb-5 space-y-3" : "contents space-y-3"}>
        {!vis && (<div className="flex items-center justify-between border-b pb-2.5">
          <h3 className="font-extrabold text-sm text-[#7a1c24]">
            {isEditing
              ? 'مراجعة / تعديل بيانات الفرد بالاسم الرباعي'
              : 'إضافة فرد جديد بالاسم الرباعي'}
          </h3>
          {typeof onClose === 'function' && (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] cursor-pointer"
            >
              إغلاق
            </button>
          )}
        </div>)}

        {(nameError || (isVisitorMode && visitorStatus.msg)) && (
          <div
            className={`p-3 rounded-2xl border text-xs font-bold ${
              nameError || visitorStatus.type === 'error'
                ? 'bg-red-50 border-red-300 text-red-800'
                : 'bg-green-50 border-green-300 text-green-900'
            }`}
          >
            {nameError || visitorStatus.msg}
          </div>
        )}

        <form onSubmit={isVisitorMode ? handleVisitorSubmit : handleAdminFormSubmit} className={`space-y-3 ${vis ? 'reg-form' : ''}`}>
          {/* الاسم الرباعي الإلزامي بالعربي فقط وبدون مسافات في أي اسم */}
          <div>
            <label className="block mb-1 text-[#7a1c24]">
              الاسم الرباعي (عربي فقط — بدون مسافة بعد أي اسم) *
            </label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <input
                required
                placeholder="الأول (بدون مسافة) *"
                className="p-2.5 border rounded-xl bg-white"
                value={formData.first_name || ''}
                onChange={e => handleArabicNameChange('first_name', e.target.value)}
              />
              <input
                required
                placeholder="الثاني (بدون مسافة) *"
                className="p-2.5 border rounded-xl bg-white"
                value={formData.second_name || ''}
                onChange={e => handleArabicNameChange('second_name', e.target.value)}
              />
              <input
                required
                placeholder="الثالث (بدون مسافة) *"
                className="p-2.5 border rounded-xl bg-white"
                value={formData.third_name || ''}
                onChange={e => handleArabicNameChange('third_name', e.target.value)}
              />
              <input
                required
                placeholder="الرابع (بدون مسافة) *"
                className="p-2.5 border rounded-xl bg-white"
                value={formData.fourth_name || ''}
                onChange={e => handleArabicNameChange('fourth_name', e.target.value)}
              />
            </div>
          </div>

          {/* اسم الدخول (يقبل إنجليزي وعربي ورموز _ . - بدون تكرار) + كلمة المرور */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block mb-1">
                اسم الدخول (غير مكرر — إنجليزي/عربي/رموز) *
              </label>
              <input
                required
                dir="auto"
                placeholder="اختر اسم دخول خاص بك (3 أحرف أو أكثر)"
                className={`w-full p-2.5 border rounded-xl bg-white text-left ${
                  isUsernameTaken
                    ? 'border-red-500 bg-red-50/40'
                    : usernameCheck.status === 'ok'
                      ? 'border-emerald-500'
                      : ''
                }`}
                value={formData.username || ''}
                onChange={e => handleUsernameInputChange(e.target.value)}
                onBlur={e => validateUniqueUsernameBeforeSave(e.target.value)}
              />
              {usernameCheck.status !== 'idle' && (
                <p
                  className={`mt-1 text-[10px] font-bold ${
                    isUsernameTaken || usernameCheck.status === 'short' || usernameCheck.status === 'error'
                      ? 'text-red-700'
                      : usernameCheck.status === 'ok'
                        ? 'text-emerald-700'
                        : 'text-gray-500'
                  }`}
                >
                  {usernameCheck.message}
                </p>
              )}
              {isUsernameTaken && Array.isArray(usernameCheck.suggestions) && usernameCheck.suggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 mt-1.5">
                  <span className="text-[10px] text-gray-600">اقتراحات متاحة:</span>
                  {usernameCheck.suggestions.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => handleApplySuggestion(sug)}
                      className="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[10px] font-black cursor-pointer"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="block mb-1">كلمة المرور *</label>
              <div className="relative">
                <input
                  required
                  type={vis && !showPass ? 'password' : 'text'}
                  autoComplete={vis ? 'new-password' : undefined}
                  className={`w-full p-2.5 border rounded-xl bg-white ${vis ? 'pl-11' : ''}`}
                  value={formData.password || ''}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                />
                {vis && (
                  <button type="button" onClick={() => setShowPass(v => !v)} aria-label="إظهار/إخفاء كلمة المرور" className="absolute left-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-lg text-[10px] font-black bg-gray-100 text-gray-700 cursor-pointer">
                    {showPass ? 'إخفاء' : 'إظهار'}
                  </button>
                )}
              </div>
              {vis && <p className="mt-1 text-[10px] text-gray-500 font-bold">اختر كلمة مرور تتذكرها — هتدخل بيها بعد الموافقة.</p>}
            </div>
          </div>

          {/* الدور والصفة + النوع + الحالة الاجتماعية */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="mb-1 flex items-center justify-between">
                <span>الصفة / الدور *</span>
                {canManageRoleLabels && !isVisitorMode && (
                  <button type="button" onClick={() => setShowRoleLabels(true)} className="text-[10px] font-black text-[#7a1c24] underline cursor-pointer">⚙️ إدارة المسميات</button>
                )}
              </label>
              <select
                className="w-full p-2.5 border rounded-xl bg-white"
                value={selectValueFor(roleLabelsCfg, formData.role || 'member', formData.permissions)}
                onChange={e => {
                  const v = e.target.value;
                  if (v.startsWith('custom:')) {
                    const c = (roleLabelsCfg.custom || []).find(x => x.id === v.slice(7));
                    if (!c) return;
                    handleRoleChange(c.base, { custom_role_id: c.id, custom_role_label: c.label });
                  } else {
                    handleRoleChange(v, { custom_role_id: '', custom_role_label: '' });
                  }
                }}
              >
                {getRoleOptions(roleLabelsCfg, { currentRole: formData.role, currentCustomId: formData.permissions?.custom_role_id })
                  .filter(o => !(isVisitorMode && (o.base === 'priest' || o.base === 'admin')))
                  .map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                {isVisitorMode && <option value="site_visitor">زائر / متفرج على الموقع فقط (خارج الخدمة)</option>}
                {/* أدوار قديمة: بتظهر بس لو الحساب الحالي مسجّل بيها عشان ما تتغيرش بالغلط */}
                {formData.role === 'meeting_servant' && <option value="meeting_servant">خادم اجتماع (قديم)</option>}
                {formData.role === 'mercy_servant' && <option value="mercy_servant">خادم إخوة رب (قديم)</option>}
                {formData.role === 'parish' && <option value="parish">شعب (رعية) (قديم)</option>}
                {formData.role === 'site_visitor' && !isVisitorMode && <option value="site_visitor">زائر (قديم)</option>}
              </select>
              {showRoleLabels && <RoleLabelsManager onClose={() => setShowRoleLabels(false)} />}
            </div>

            <div>
              <label className="block mb-1">النوع *</label>
              <select
                className="w-full p-2.5 border rounded-xl bg-white"
                value={formData.gender || 'ذكر'}
                onChange={e => {
                  const nextGender = e.target.value;
                  setFormData({
                    ...formData,
                    gender: nextGender,
                    guardian_type:
                      formData.role === 'parent' || formData.is_parent_guardian
                        ? (nextGender === 'أنثى' ? 'mother' : 'father')
                        : formData.guardian_type
                  });
                }}
              >
                <option value="ذكر">♂️ ذكر</option>
                <option value="أنثى">♀️ أنثى</option>
              </select>
            </div>

            <div>
              <label className="block mb-1">الحالة الاجتماعية *</label>
              <select
                className="w-full p-2.5 border rounded-xl bg-white"
                value={normalizeMarital(formData.marital_status)}
                onChange={e => {
                  const nextMarital = e.target.value;
                  const nextIsMarried = nextMarital === 'متزوج';
                  setFormData({
                    ...formData,
                    marital_status: nextMarital,
                    is_parent_guardian: nextIsMarried ? Boolean(formData.is_parent_guardian) : false,
                    guardian_type:
                      nextIsMarried && (formData.role === 'parent' || formData.is_parent_guardian)
                        ? (formData.guardian_type || (formData.gender === 'أنثى' ? 'mother' : 'father'))
                        : (formData.role === 'parent' ? (formData.gender === 'أنثى' ? 'mother' : 'father') : '')
                  });
                }}
              >
                {MARITAL_CHOICES.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>

          {/* صفة مزدوجة: خادم وولي أمر معاً أو متزوج ولي أمر */}
          {!isObserverVisitor && (isMarried || isServantRoleSelected || effectiveRole === 'parent') && (
            <div className="bg-amber-50 p-3 rounded-2xl border border-amber-200 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer font-extrabold text-amber-950">
                <input
                  type="checkbox"
                  checked={effectiveRole === 'parent' || Boolean(formData.is_parent_guardian)}
                  onChange={e => {
                    const checked = e.target.checked;
                    setFormData({
                      ...formData,
                      is_parent_guardian: checked,
                      is_parish: checked ? true : formData.is_parish,
                      guardian_type: checked
                        ? (formData.guardian_type || (formData.gender === 'أنثى' ? 'mother' : 'father'))
                        : '',
                      family_role: checked
                        ? ((formData.guardian_type || (formData.gender === 'أنثى' ? 'mother' : 'father')) === 'mother' ? 'الأم' : 'الأب')
                        : (isMarried ? 'متزوج' : formData.family_role)
                    });
                  }}
                />
                <span>
                  {isServantRoleSelected
                    ? 'ولي أمر أيضاً (خادم + ولي أمر لربط الأولاد)'
                    : 'متزوج ولي أمر (لإضافة الأولاد وربط الأسرة — لو غير محدد يبقى متزوج فقط بدون أولاد)'}
                </span>
              </label>

              {(effectiveRole === 'parent' || Boolean(formData.is_parent_guardian)) && (
                <div className="pt-1">
                  <label className="block mb-1 text-[#7a1c24] font-extrabold">صفة ولي الأمر (الأب / الأم) — شعب:</label>
                  <select
                    className="w-full p-2.5 border border-amber-300 rounded-xl bg-white"
                    value={formData.guardian_type || (formData.gender === 'أنثى' ? 'mother' : 'father')}
                    onChange={e => {
                      const nextG = e.target.value === 'mother' ? 'mother' : 'father';
                      setFormData({
                        ...formData,
                        guardian_type: nextG,
                        gender: nextG === 'mother' ? 'أنثى' : 'ذكر',
                        family_role: nextG === 'mother' ? 'الأم' : 'الأب',
                        is_parish: true
                      });
                    }}
                  >
                    <option value="father">👨 الأب (شعب / ولي أمر)</option>
                    <option value="mother">👩 الأم (شعب / ولي أمر)</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {/* تاريخ الميلاد: اليوم ثم الشهر ثم السنة من اليمين */}
          <div>
            <label className="block mb-1 text-[#7a1c24]">
              تاريخ الميلاد (اليوم / الشهر / السنة)
            </label>
            <div dir="rtl" className="grid grid-cols-3 gap-2">
              <select
                className="w-full p-2.5 border rounded-xl bg-white"
                value={dobDay}
                onChange={e => handleDobPartChange(e.target.value, dobMonth, dobYear)}
              >
                <option value="">اليوم</option>
                {daysList.map(d => (
                  <option key={d} value={d}>{d.padStart(2, '0')}</option>
                ))}
              </select>

              <select
                className="w-full p-2.5 border rounded-xl bg-white"
                value={dobMonth}
                onChange={e => handleDobPartChange(dobDay, e.target.value, dobYear)}
              >
                <option value="">الشهر</option>
                {monthsList.map(m => (
                  <option key={m.v} value={m.v}>{m.l}</option>
                ))}
              </select>

              <select
                className="w-full p-2.5 border rounded-xl bg-white"
                value={dobYear}
                onChange={e => handleDobPartChange(dobDay, dobMonth, e.target.value)}
              >
                <option value="">السنة</option>
                {yearsList.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          {!isVisitorMode && (
            <div>
              <label className="block mb-1">حالة الفرد (افتقاد / متابعة / ترحيم)</label>
              <select
                className="w-full p-2.5 border rounded-xl bg-[#fbfaf7]"
                value={formData.member_status || 'active'}
                onChange={e => setFormData({ ...formData, member_status: e.target.value })}
              >
                <option value="active">نشط / موجود</option>
                <option value="needs_visitation">محتاج افتقاد</option>
                <option value="inactive">منقطع / غياب</option>
                <option value="transferred">منتقل خارج الكنيسة</option>
                <option value="departed">منتقل للسماء (ذكرى ترحيم)</option>
              </select>
            </div>
          )}

          {/* شماس + رتبة الشماسية من الجدول بدون كتابة يدوية */}
          <div className="bg-purple-50 p-3 rounded-2xl border border-purple-200 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer font-bold text-purple-950">
              <input
                type="checkbox"
                checked={Boolean(formData.is_deacon)}
                onChange={e => {
                  const checked = e.target.checked;
                  setFormData({
                    ...formData,
                    is_deacon: checked,
                    deacon_rank: checked
                      ? (formData.deacon_rank || effectiveDeaconRanks[0]?.value || '')
                      : ''
                  });
                }}
              />
              هل هذا الشخص شماس؟
            </label>
            {formData.is_deacon && (
              <div>
                <label className="block mb-1 text-purple-900 text-[11px]">رتبة الشماسية (اختيار من الجدول فقط — بدون كتابة يدوية) *</label>
                <select
                  required
                  className="w-full p-2 border rounded-xl bg-white"
                  value={formData.deacon_rank || normalizeDeaconRank(formData.deacon_rank) || effectiveDeaconRanks[0]?.value || ''}
                  onChange={e => setFormData({ ...formData, deacon_rank: e.target.value })}
                >
                  <option value="">-- اختر رتبة الشماسية من الجدول --</option>
                  {effectiveDeaconRanks.map((rk, idx) => (
                    <option key={rk.value || idx} value={rk.value}>
                      {rk.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* نوع الارتباط: خدمة معينة / خدمة شعب فقط / اجتماع الصالة / خارج الخدمة (Click Out) */}
          <div className="bg-cyan-50/60 p-3 rounded-2xl border border-cyan-200 space-y-2">
            <label className="block text-cyan-950 font-extrabold">
              🔗 نوع الارتباط بالخدمة أو الاجتماع بعد القبول (Accepted):
            </label>
            <select
              className="w-full p-2.5 border border-cyan-300 rounded-xl bg-white"
              value={engagementMode}
              onChange={e => handleEngagementModeChange(e.target.value)}
            >
              {(allGroupStagesFlat.length > 0 || engagementMode === 'specific_service') && (
                <option value="specific_service">📌 مرتبط بخدمة / مرحلة محددة</option>
              )}
              {engagementMode === 'parish_only' && <option value="parish_only">⛪ خدمة شعب فقط</option>}
              {engagementMode === 'hall_meeting' && <option value="hall_meeting">🏛️ اجتماع الصالة</option>}
              <option value="not_in_service">🚪 غير مرتبط بخدمة (زائر موقع)</option>
            </select>
            {allGroupStagesFlat.length === 0 && (
              <p className="text-[11px] text-amber-800 font-bold">لا توجد خدمات مضافة بعد. أضف الخدمات من لوحة الأدمن لتظهر هنا للتسجيل.</p>
            )}
          </div>

          {!isVisitorMode && !isObserverVisitor && formData.role === 'priest' && (
            <div className="bg-amber-50 p-3 rounded-2xl border border-amber-200 space-y-2">
              <span className="block text-[11px] text-amber-950 font-extrabold">✝ بيانات الكهنوت والسيامة والعائلة والواتساب:</span>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block mb-1 text-[10px]">الدرجة</label>
                  <select className="w-full p-2 border rounded-xl bg-white" value={formData.priest_degree || 'قس'} onChange={e => setFormData({ ...formData, priest_degree: e.target.value })}>
                    <option value="قس">قس</option><option value="قمص">قمص</option><option value="أسقف / مطران">أسقف / مطران</option>
                  </select>
                </div>
                <div><label className="block mb-1 text-[10px]">تاريخ السيامة</label><input type="date" className="w-full p-2 border rounded-xl bg-white" value={formData.ordination_date || ''} onChange={e => setFormData({ ...formData, ordination_date: e.target.value })} /></div>
                <div><label className="block mb-1 text-[10px]">تاريخ الترقية</label><input type="date" className="w-full p-2 border rounded-xl bg-white" value={formData.promotion_date || ''} onChange={e => setFormData({ ...formData, promotion_date: e.target.value })} /></div>
              </div>
              {formData.priest_degree !== 'أسقف / مطران' && (
                <div className="grid grid-cols-2 gap-2">
                  <input placeholder="الاسم الرباعي لزوجة الأب الكاهن" className="p-2 border rounded-xl bg-white" value={formData.priest_wife_full_name || ''} onChange={e => setFormData({ ...formData, priest_wife_full_name: e.target.value })} />
                  <input type="tel" placeholder="تليفون الزوجة" className="p-2 border rounded-xl bg-white" value={formData.priest_wife_phone || ''} onChange={e => setFormData({ ...formData, priest_wife_phone: e.target.value })} />
                </div>
              )}
              <input placeholder="تفاصيل الأبناء / ملاحظات اليوبيل..." className="w-full p-2 border rounded-xl bg-white" value={formData.priest_family_notes || ''} onChange={e => setFormData({ ...formData, priest_family_notes: e.target.value })} />
              <div className="grid sm:grid-cols-2 gap-2 pt-1 border-t border-amber-200">
                <input placeholder="رقم الواتساب الخاص بأبونا للإرسال" className="p-2 border rounded-xl bg-white" value={formData.whatsapp_sender_phone || ''} onChange={e => setFormData({ ...formData, whatsapp_sender_phone: e.target.value })} />
                <label className="flex items-center gap-2 text-[11px] text-amber-950 cursor-pointer">
                  <input type="checkbox" checked={formData.can_manage_wa_templates !== false} onChange={e => setFormData({ ...formData, can_manage_wa_templates: e.target.checked })} />
                  السماح بتعديل وإضافة قوالب الواتساب
                </label>
              </div>
            </div>
          )}

          {!isObserverVisitor && formData.role === 'worker' && (
            <div><label className="block mb-1">وظيفة العامل / الفراش</label><input className="w-full p-2.5 border rounded-xl" placeholder="اكتب الوظيفة" value={formData.church_job || ''} onChange={e => setFormData({ ...formData, church_job: e.target.value })} /></div>
          )}

          {/* بيانات المخدوم / الشعب / اجتماع الصالة عند التواجد */}
          {!isObserverVisitor && engagementMode !== 'not_in_service' && (formData.role === 'member' || formData.role === 'parish' || isParishRole) && !isServantRoleSelected && (
            <>
              {engagementMode === 'specific_service' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block mb-1">① الخدمة</label>
                    <select
                      className="w-full p-2.5 border rounded-xl bg-amber-50/40"
                      value={formData.detailed_stage || ''}
                      onChange={e => {
                        const nextStage = e.target.value;
                        const nextStageClasses = getClassesForServiceHelper(nextStage, effectiveGroups, services);
                        const keepCurrentClass = nextStageClasses.some(c => c.value === formData.assigned_class);
                        setFormData({
                          ...formData,
                          detailed_stage: nextStage,
                          assigned_class: keepCurrentClass ? formData.assigned_class : ''
                        });
                      }}
                    >
                      <option value="">-- اختر الخدمة --</option>
                      {memberServiceOptions.length === 0 && <option value="" disabled>لا توجد خدمات مضافة بعد</option>}
                      {memberServiceOptions.map((st, i) => <option key={i} value={st}>{st}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1">② السنة الدراسية / الفصل التابع للخدمة</label>
                    <select
                      className="w-full p-2.5 border rounded-xl bg-white"
                      value={formData.assigned_class || ''}
                      onChange={e => setFormData({ ...formData, assigned_class: e.target.value })}
                    >
                      <option value="">-- اختر السنة أو الفصل --</option>
                      {getClassesForServiceHelper(formData.detailed_stage, effectiveGroups, services).map((srv) => (
                        <option key={srv.id || srv.value} value={srv.value}>
                          {srv.yearName ? `${srv.yearName} ← ${srv.label}` : srv.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {!isVisitorMode && (
                <div>
                  <label className="block mb-1">أب الاعتراف</label>
                  <select className="w-full p-2.5 border rounded-xl bg-white" value={formData.confession_father_id || ''} onChange={e => setFormData({ ...formData, confession_father_id: e.target.value })}>
                    <option value="">-- اختر --</option>
                    {safePriestsList.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                  </select>
                </div>
              )}
            </>
          )}

          {!isObserverVisitor && (
            <ExtraAssignmentsEditor
              value={formData.permissions?.extra_assignments}
              onChange={(rows) => setFormData({ ...formData, permissions: { ...(formData.permissions || {}), extra_assignments: rows } })}
              groups={effectiveGroups}
              services={services}
              getClasses={getClassesForServiceHelper}
            />
          )}

          {/* بيانات الخادم والخدمات المتاحة عنده */}
          {isServantRoleSelected && (
            <div className="bg-emerald-50/50 p-3 rounded-2xl border border-emerald-200 space-y-3">
              <div>
                <label className="block mb-1 text-cyan-950 font-extrabold">
                  ⚖️ تخصيص النوع للخادم (مهم في إعدادي وثانوي والخدمات المقسمة):
                </label>
                <select
                  className="w-full p-2.5 border border-cyan-300 rounded-xl bg-white"
                  value={formData.permissions?.service_gender_scope || 'الكل'}
                  onChange={e => setFormData({
                    ...formData,
                    permissions: { ...(formData.permissions || {}), service_gender_scope: e.target.value }
                  })}
                >
                  <option value="الكل">👥 الكل (بنين وبنات / عام)</option>
                  <option value="بنين">♂️ بنين فقط (ذكور)</option>
                  <option value="بنات">♀️ بنات فقط (إناث)</option>
                </select>
              </div>

              <div>
                <label className="block mb-1.5 text-[#7a1c24] font-extrabold">
                  ① اختر الخدمة التي يخدم فيها الخادم (من الخدمات المتاحة — يمكن اختيار أكثر من خدمة):
                </label>
                <div className="flex flex-wrap gap-1.5 bg-white p-2.5 rounded-xl border max-h-36 overflow-y-auto">
                  {servantServicesList.map((srvName, idx) => {
                    const isSelected = selectedServantStages.includes(srvName);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleMultiFieldValue('detailed_stage', srvName)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition ${
                          isSelected
                            ? 'bg-[#7a1c24] text-white border-[#7a1c24]'
                            : 'bg-gray-50 text-gray-800 hover:bg-amber-50'
                        }`}
                      >
                        {isSelected ? '✓ ' : '+ '}{srvName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedServantStages.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-blue-950 font-extrabold">
                    ② اختر السنوات أو الفصول التابعة لكل خدمة للخادم:
                  </label>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {selectedServantStages.map((srvName, sIdx) => {
                      const hierarchy = buildServiceHierarchy(srvName, effectiveGroups, services);
                      return (
                        <div key={sIdx} className="bg-white p-2.5 rounded-xl border space-y-2">
                          <div className="text-[11px] font-black text-[#7a1c24] flex items-center justify-between">
                            <span>📌 خدمة: {srvName}</span>
                            <span className="text-[10px] text-gray-400">{hierarchy.allClasses.length} خيار</span>
                          </div>

                          {hierarchy.years.length > 0 && (
                            <div className="space-y-1.5">
                              {hierarchy.years.map((yr, yIdx) => (
                                <div key={yIdx} className="p-2 rounded-lg bg-[#fbfaf7] border space-y-1">
                                  <div className="text-[10px] font-black text-gray-800">
                                    {yr.yearName}
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {yr.selectableOptions.map((optItem) => {
                                      const checked = selectedServantClasses.includes(optItem.value);
                                      return (
                                        <label
                                          key={optItem.id || optItem.value}
                                          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer text-[11px] ${
                                            checked ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-gray-800'
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            className="hidden"
                                            checked={checked}
                                            onChange={() => toggleMultiFieldValue('assigned_class', optItem.value)}
                                          />
                                          {checked ? '✓ ' : ''}{optItem.label}
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {!isVisitorMode && (
                <div>
                  <label className="block mb-1">أب الاعتراف</label>
                  <select className="w-full p-2.5 border rounded-xl bg-white" value={formData.confession_father_id || ''} onChange={e => setFormData({ ...formData, confession_father_id: e.target.value })}>
                    <option value="">-- اختر --</option>
                    {safePriestsList.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                  </select>
                </div>
              )}
            </div>
          )}

          {!isVisitorMode && !isObserverVisitor && isEditing && formData?.id && (
            <ChildrenMatchSuggest person={formData} users={searchPool} supabase={supabase} onLinked={onRefresh} />
          )}

          {/* ربط ولي الأمر للأولاد / المخدومين — يظهر فقط من الداخل وليس للزائر من بره */}
          {!isVisitorMode && !isObserverVisitor && (formData.role === 'member' || isParentWithChildren) && (
            <div className="bg-blue-50/40 p-3 rounded-2xl border border-blue-200 space-y-2.5">
              <span className="block text-[#7a1c24] font-extrabold">
                👨‍👩‍👦 ربط بحساب ولي الأمر (تحديد الأب والأم من الداخل عند القبول أو التعديل):
              </span>
              <div className="grid sm:grid-cols-2 gap-2">
                <PersonNameSearch label="🔎 بحث عن الأب بالاسم" users={searchPool} excludeId={formData.id} wantGender="ذكر"
                  onPick={(u) => setFormData({ ...formData, parent_id: u.id, father_id: u.id })} />
                <PersonNameSearch label="🔎 بحث عن الأم بالاسم" users={searchPool} excludeId={formData.id} wantGender="أنثى"
                  onPick={(u) => setFormData({ ...formData, mother_id: u.id })} />
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1 text-[11px] text-sky-950">👨 ولي الأمر (الأب / خادم / شعب):</label>
                  <select
                    className="w-full p-2.5 border rounded-xl bg-white"
                    value={formData.parent_id || ''}
                    onChange={e => setFormData({
                      ...formData,
                      parent_id: e.target.value,
                      father_id: e.target.value
                    })}
                  >
                    <option value="">-- اختر الأب (اختياري) --</option>
                    {safeParentsList
                      .filter(p => detectGuardianType(p) !== 'mother')
                      .map(p => (
                        <option key={p.id} value={p.id}>
                          {p.full_name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-1 text-[11px] text-pink-950">👩 ولي الأمر (الأم / خادمة / شعب):</label>
                  <select
                    className="w-full p-2.5 border rounded-xl bg-white"
                    value={formData.mother_id || ''}
                    onChange={e => setFormData({
                      ...formData,
                      mother_id: e.target.value
                    })}
                  >
                    <option value="">-- اختر الأم (اختياري) --</option>
                    {safeParentsList
                      .filter(p => detectGuardianType(p) === 'mother' || p.guardian_type === 'mother' || ['الأم', 'أم', 'والدة'].includes(String(p.family_role || '').trim()))
                      .map(p => (
                        <option key={p.id} value={p.id}>
                          {p.full_name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* رقم الهاتف + العمل / الوظيفة */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block mb-1">رقم الهاتف *</label>
              <input
                required
                type="tel"
                className="w-full p-2.5 border rounded-xl bg-white"
                value={formData.phone || ''}
                onChange={e => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block mb-1">العمل / الوظيفة</label>
              <input
                className="w-full p-2.5 border rounded-xl bg-white"
                placeholder="مهندس / طالب..."
                value={formData.job_title || ''}
                onChange={e => setFormData({ ...formData, job_title: e.target.value })}
              />
            </div>
            {!isVisitorMode && (
              <>
                <div>
                  <label className="block mb-1">حالة العمل</label>
                  <select
                    className="w-full p-2.5 border rounded-xl bg-white"
                    value={formData.employment_status || ''}
                    onChange={e => setFormData({ ...formData, employment_status: e.target.value })}
                  >
                    <option value="">— غير محدد —</option>
                    {EMPLOYMENT_CHOICES.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <label className="flex items-center gap-2 p-2.5 border rounded-xl bg-white cursor-pointer flex-1">
                    <input type="checkbox" checked={Boolean(formData.has_dependents)} onChange={e => setFormData({ ...formData, has_dependents: e.target.checked })} className="w-4 h-4 accent-[#7a1c24]" />
                    <span>يعول أسرة</span>
                  </label>
                  {formData.has_dependents && (
                    <input type="number" min="0" className="w-20 p-2.5 border rounded-xl bg-white" placeholder="العدد" value={formData.dependents_count || ''} onChange={e => setFormData({ ...formData, dependents_count: e.target.value })} />
                  )}
                </div>
              </>
            )}
          </div>

          {/* المنطقة والشارع وتفاصيل السكن — بنفس تخطيط الصورة */}
          <div className="bg-[#fbfaf7] p-3.5 rounded-2xl border border-amber-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-[#7a1c24] font-extrabold">
                🏠 المنطقة والشارع وتفاصيل السكن (كتابة حرة مفتوحة وتخزين مباشر)
              </strong>
              <span className="text-[10px] text-gray-500">اكتب اسم الشارع أو المنطقة كما تريد تخزينه</span>
            </div>

            {/* الصف الأول: اسم الشارع الأساسي (إجباري *) ثم المنطقة / القطاع الأساسي (إجباري *) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block mb-1 text-[#7a1c24]">
                  اسم الشارع الأساسي (كتابة حرة) *
                </label>
                <input
                  required
                  placeholder="اكتب اسم الشارع"
                  className="w-full p-2.5 border rounded-xl bg-white"
                  value={formData.street_name || ''}
                  onChange={e => {
                    if (nameError) setNameError('');
                    setFormData({ ...formData, street_name: e.target.value, street_id: '' });
                  }}
                />
              </div>

              <div>
                <label className="block mb-1 text-[#7a1c24]">
                  المنطقة / القطاع الأساسي (كتابة حرة) *
                </label>
                <input
                  required
                  placeholder="اكتب اسم المنطقة"
                  className="w-full p-2.5 border rounded-xl bg-white"
                  value={formData.sector || ''}
                  onChange={e => {
                    if (nameError) setNameError('');
                    setFormData({ ...formData, sector: e.target.value });
                  }}
                />
              </div>
            </div>

            {/* الصف الثاني: رقم / اسم العمارة + الدور + رقم الشقة */}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block mb-1 text-[11px]">رقم / اسم العمارة</label>
                <input
                  placeholder="رقم / اسم العمارة"
                  className="w-full p-2 border rounded-xl bg-white"
                  value={formData.building_no || ''}
                  onChange={e => setFormData({ ...formData, building_no: e.target.value })}
                />
              </div>
              <div>
                <label className="block mb-1 text-[11px]">الدور</label>
                <input
                  placeholder="الدور"
                  className="w-full p-2 border rounded-xl bg-white"
                  value={formData.floor_no || ''}
                  onChange={e => setFormData({ ...formData, floor_no: e.target.value })}
                />
              </div>
              <div>
                <label className="block mb-1 text-[11px]">رقم الشقة</label>
                <input
                  placeholder="رقم الشقة"
                  className="w-full p-2 border rounded-xl bg-white"
                  value={formData.apartment_no || ''}
                  onChange={e => setFormData({ ...formData, apartment_no: e.target.value })}
                />
              </div>
            </div>

            {/* الصف الثالث: العنوان التفصيلي * + ملاحظات العنوان / علامة مميزة */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block mb-1">العنوان التفصيلي *</label>
                <input
                  required
                  placeholder="الشارع، رقم العقار، المنطقة..."
                  className="w-full p-2.5 border rounded-xl bg-white"
                  value={formData.address || ''}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                />
              </div>
              <div>
                <label className="block mb-1">ملاحظات العنوان / علامة مميزة</label>
                <input
                  placeholder="بجوار... / تفاصيل إضافية"
                  className="w-full p-2.5 border rounded-xl bg-white"
                  value={formData.address_notes || ''}
                  onChange={e => setFormData({ ...formData, address_notes: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className={`flex justify-end gap-2 pt-2 ${vis ? 'reg-foot sticky bottom-0 -mx-5 px-5 py-3 bg-white/95 backdrop-blur border-t' : ''}`}>
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-xl cursor-pointer">
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submittingVisitor || usernameCheck.status === 'checking'}
              className={`px-5 py-2 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl shadow cursor-pointer disabled:opacity-60 ${vis ? 'flex-1 sm:flex-none py-3 font-black text-sm' : ''}`}
            >
              {submittingVisitor
                ? 'جاري الإرسال...'
                : isEditing
                  ? 'حفظ التعديلات / قبول'
                  : isVisitorMode
                    ? 'إرسال طلب التسجيل'
                    : 'إنشاء'}
            </button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}