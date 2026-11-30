import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { logActivity } from '../lib/activityLogger';
import { FAMILY_SECTIONS, ALL_FIELDS, DATE_KEYS, NUMBER_KEYS, emptyNewFields, fmtValue, validateFamily } from '../lib/familyFields';
import { buildColumns, exportCsv, printFamiliesSheet, printFamilyFile, ageFromDob } from '../lib/familiesPrint';
import {
  ShieldAlert, UserPlus, Search, Lock, Paperclip, Upload,
  Eye, ExternalLink, Edit3, Trash2, Send, CheckCircle2, X, Layers, Printer, FileSpreadsheet, LayoutGrid, Table2
} from 'lucide-react';

const ATTACHMENT_TYPES = ['صورة بطاقة', 'عقد إيجار', 'تحاليل وأشعة', 'إيصال كهرباء ومرافق', 'أخرى'];

// الملف السري للحالة: للأب الكاهن فقط
const NEED_TYPES = [
  { key: 'financial', label: 'احتياج مادي', icon: '💰' },
  { key: 'psychological', label: 'احتياج نفسي', icon: '🧠' },
  { key: 'health', label: 'احتياج صحي', icon: '🩺' },
  { key: 'educational', label: 'احتياج تعليمي', icon: '🎓' },
  { key: 'social', label: 'احتياج اجتماعي', icon: '👥' },
  { key: 'spiritual', label: 'احتياج روحي', icon: '✝' }
];
const NEED_LEVELS = [
  { id: 'normal', label: 'عادي', cls: 'bg-sky-100 text-sky-900' },
  { id: 'medium', label: 'متوسط', cls: 'bg-amber-100 text-amber-900' },
  { id: 'urgent', label: 'عاجل', cls: 'bg-red-100 text-red-800' }
];
const emptyConfidential = () => ({
  linked_user_id: '',
  care_profile: { needs: {}, next_followup: '', private_notes: '' }
});
const hasConfidentialContent = (c) =>
  Boolean(c?.linked_user_id) ||
  Object.values(c?.care_profile?.needs || {}).some(n => n?.on) ||
  Boolean(c?.care_profile?.next_followup) || Boolean(String(c?.care_profile?.private_notes || '').trim());

const makeEmptyFamily = () => ({
  priest_id: '',
  head_first: '', head_second: '', head_third: '', head_fourth: '',
  phone: '', dob: '', head_qualification: '', job: '',
  spouse_first: '', spouse_second: '', spouse_third: '', spouse_fourth: '',
  spouse_phone: '', spouse_dob: '', spouse_qualification: '', spouse_job: '',
  area: '', area_type: 'منطقة شعبية', poverty_level: 'حالة مستترة', housing: 'إيجار جديد',
  monthly_expenses: 0, needs_monthly_aid: false, monthly_aid_amount: 0,
  house_needs: '', case_notes: '', children: [], pendingAttachments: [],
  ...emptyNewFields()
});

export default function HiddenFamiliesPage({ currentUser, users = [], onRefresh }) {
  const isAdmin = currentUser?.role === 'admin';
  const isPriest = currentUser?.role === 'priest';
  const canEditOrDelete = isAdmin || isPriest;
  const canSeeConfidential = isPriest; // الملف السري: الأب الكاهن فقط

  const priestsList = useMemo(() => users.filter(u => u.role === 'priest'), [users]);

  const [tab, setTab] = useState('list'); // 'list' | 'add' | 'requests'
  const [families, setFamilies] = useState([]);
  const [familyAttachments, setFamilyAttachments] = useState([]);
  const [caseCategories, setCaseCategories] = useState([]);
  const [editRequests, setEditRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQ, setSearchQ] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [catTab, setCatTab] = useState('ov');

  const [famForm, setFamForm] = useState(() => makeEmptyFamily());
  const [confMap, setConfMap] = useState({});
  const [confForm, setConfForm] = useState(emptyConfidential());
  const [linkSearch, setLinkSearch] = useState('');
  const [needFilter, setNeedFilter] = useState('all');
  const [viewMode, setViewMode] = useState('cards'); // cards | table
  const [includeConf, setIncludeConf] = useState(false);
  const [sortBy, setSortBy] = useState('case'); // case | need | aid | name
  const [editingFamId, setEditingFamId] = useState(null);
  const [tempChild, setTempChild] = useState({
    child_name: '', dob: '', stage: '', marital_status: 'أعزب', has_disability: false, disability_details: ''
  });
  const [selectedUploadType, setSelectedUploadType] = useState('صورة بطاقة');
  const [uploadingAttach, setUploadingAttach] = useState(false);
  const [saving, setSaving] = useState(false);

  const [inspectFamily, setInspectFamily] = useState(null);
  const [requestModalFamily, setRequestModalFamily] = useState(null);
  const [requestType, setRequestType] = useState('edit');
  const [requestDetails, setRequestDetails] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fmRes, attRes, catRes, reqRes] = await Promise.all([
        supabase
          .from('pastoral_families')
          .select('*, children:family_children(*)')
          .order('case_number', { ascending: true }),
        supabase
          .from('family_attachments')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('case_categories')
          .select('*')
          .order('sort_order', { ascending: true }),
        supabase
          .from('church_notifications')
          .select('*')
          .eq('type', 'hidden_family_edit_request')
          .order('created_at', { ascending: false })
      ]);

      if (canSeeConfidential) {
        const cf = await supabase.from('family_confidential').select('*');
        if (!cf.error && Array.isArray(cf.data)) {
          const m = {};
          cf.data.forEach(r => { m[String(r.family_id)] = r; });
          setConfMap(m);
        }
      }
      if (fmRes.data) setFamilies(fmRes.data);
      if (attRes.data) setFamilyAttachments(attRes.data);
      if (catRes.data) setCaseCategories(catRes.data);
      if (reqRes.data) {
        const parsedReqs = reqRes.data.map(r => {
          let meta = {};
          try { meta = r.message ? JSON.parse(r.message) : {}; } catch { meta = {}; }
          return {
            id: r.id,
            is_read: r.is_read,
            created_at: r.created_at,
            ...meta
          };
        });
        setEditRequests(parsedReqs);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser?.id]);

  const categoryNames = caseCategories.length > 0
    ? caseCategories
    : [
        { id: '1', name: 'حالة مستترة', icon: '🕊️' },
        { id: '2', name: 'إخوة الرب (مفتقرة جداً)', icon: '❤️' },
        { id: '3', name: 'متوسطة الاحتياج', icon: '⚖️' },
        { id: '4', name: 'مستقرة', icon: '✅' }
      ];

  const handleUploadAttachment = async (file, attachType, targetFamilyId = null) => {
    if (!file) return;
    setUploadingAttach(true);
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const safePath = `${targetFamilyId || 'hidden_' + currentUser.id}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: upErr } = await supabase.storage.from('family-attachments').upload(safePath, file, { upsert: true });
      if (upErr) {
        alert('تعذر رفع الملف (' + upErr.message + ').');
        return;
      }
      const { data: pub } = supabase.storage.from('family-attachments').getPublicUrl(safePath);
      const fileUrl = pub?.publicUrl || '';

      if (targetFamilyId && canEditOrDelete) {
        const { data: savedRow, error: insErr } = await supabase
          .from('family_attachments')
          .insert([{
            family_id: targetFamilyId,
            attachment_type: attachType,
            file_name: file.name,
            file_url: fileUrl,
            uploaded_by: currentUser.id
          }])
          .select()
          .single();
        if (!insErr && savedRow) {
          setFamilyAttachments(prev => [savedRow, ...prev]);
        }
      } else {
        setFamForm(prev => ({
          ...prev,
          pendingAttachments: [
            ...(prev.pendingAttachments || []),
            { tempId: `tmp_${Date.now()}`, attachment_type: attachType, file_name: file.name, file_url: fileUrl }
          ]
        }));
      }
    } finally {
      setUploadingAttach(false);
    }
  };

  const saveConfidential = async (familyId) => {
    if (!canSeeConfidential || !familyId) return;
    const hasContent = hasConfidentialContent(confForm);
    const existing = confMap[String(familyId)];
    if (!hasContent && !existing) return;
    const row = {
      family_id: String(familyId),
      linked_user_id: confForm.linked_user_id || null,
      care_profile: confForm.care_profile,
      updated_by: currentUser?.full_name || '',
      updated_at: new Date().toISOString()
    };
    const { data, error } = await supabase
      .from('family_confidential')
      .upsert([row], { onConflict: 'family_id' })
      .select()
      .single();
    if (!error && data) setConfMap(prev => ({ ...prev, [String(familyId)]: data }));
  };

  const handleSaveFamily = async (e) => {
    e.preventDefault();
    if (editingFamId && !canEditOrDelete) {
      alert('🔒 غير مسموح بتعديل بيانات الأسرة بعد الحفظ إلا بالرجوع للأب الكاهن أو السوبر أدمن.');
      return;
    }

    const head_name = [famForm.head_first, famForm.head_second, famForm.head_third, famForm.head_fourth]
      .map(s => s.trim())
      .filter(Boolean)
      .join(' ');
    const spouse_full_name = [famForm.spouse_first, famForm.spouse_second, famForm.spouse_third, famForm.spouse_fourth]
      .map(s => s.trim())
      .filter(Boolean)
      .join(' ');

    if (!head_name) return alert('أدخل الاسم الرباعي لرب الأسرة');
    const vErr = validateFamily(famForm);
    if (vErr) return alert('⚠️ ' + vErr);

    const chosenPriestId =
      famForm.priest_id ||
      (isPriest ? currentUser.id : '') ||
      currentUser?.confession_father_id ||
      priestsList[0]?.id ||
      null;

    setSaving(true);
    try {
      const { children, pendingAttachments, case_number, id, created_at, ...rest } = famForm;
      const servantSignature = !editingFamId
        ? `[أُضيفت بواسطة: ${currentUser?.full_name || 'خادم الأسر المستترة'}]`
        : '';

      const combinedNotes = [
        rest.case_notes || '',
        servantSignature && !(rest.case_notes || '').includes(servantSignature) ? servantSignature : ''
      ].filter(Boolean).join(' • ');

      const payload = {
        ...rest,
        priest_id: chosenPriestId,
        head_name,
        spouse_full_name,
        case_notes: combinedNotes,
        monthly_expenses: Number(famForm.monthly_expenses || 0),
        monthly_aid_amount: Number(famForm.monthly_aid_amount || 0)
      };
      DATE_KEYS.forEach(k => { payload[k] = famForm[k] || null; });
      NUMBER_KEYS.forEach(k => {
        if (k === 'monthly_expenses' || k === 'monthly_aid_amount') return;
        payload[k] = famForm[k] === '' || famForm[k] === null || famForm[k] === undefined ? null : Number(famForm[k]);
      });

      if (editingFamId) {
        const { data: fam, error } = await supabase
          .from('pastoral_families')
          .update(payload)
          .eq('id', editingFamId)
          .select()
          .single();
        if (error) throw new Error(error.message);

        await supabase.from('family_children').delete().eq('family_id', editingFamId);
        let savedKids = [];
        if (children?.length > 0) {
          const kidsPayload = children.map(c => ({
            family_id: editingFamId,
            child_name: c.child_name,
            dob: c.dob || null,
            stage: c.stage || '',
            marital_status: c.marital_status || 'أعزب',
            has_disability: Boolean(c.has_disability),
            disability_details: c.disability_details || ''
          }));
          const { data: k } = await supabase.from('family_children').insert(kidsPayload).select();
          if (k) savedKids = k;
        }
        setFamilies(prev => prev.map(f => (f.id === editingFamId ? { ...fam, children: savedKids } : f)));
        logActivity({
          user: currentUser,
          actionType: 'تعديل_أسرة_مستترة',
          targetTable: 'pastoral_families',
          targetId: editingFamId,
          description: `عدّل بيانات الأسرة المستترة: ${head_name}`
        });
        await saveConfidential(editingFamId);
        setEditingFamId(null);
        setFamForm(makeEmptyFamily());
        setConfForm(emptyConfidential());
        setTab('list');
        alert('تم تعديل بيانات الأسرة بنجاح ✅');
      } else {
        const { data: fam, error } = await supabase
          .from('pastoral_families')
          .insert([payload])
          .select()
          .single();
        if (error) throw new Error(error.message);

        let savedKids = [];
        if (children?.length > 0) {
          const kidsPayload = children.map(c => ({
            family_id: fam.id,
            child_name: c.child_name,
            dob: c.dob || null,
            stage: c.stage || '',
            marital_status: c.marital_status || 'أعزب',
            has_disability: Boolean(c.has_disability),
            disability_details: c.disability_details || ''
          }));
          const { data: k } = await supabase.from('family_children').insert(kidsPayload).select();
          if (k) savedKids = k;
        }

        if (pendingAttachments?.length > 0) {
          const attPayload = pendingAttachments.map(a => ({
            family_id: fam.id,
            attachment_type: a.attachment_type,
            file_name: a.file_name,
            file_url: a.file_url,
            uploaded_by: currentUser.id
          }));
          const { data: savedAtts } = await supabase.from('family_attachments').insert(attPayload).select();
          if (savedAtts) setFamilyAttachments(prev => [...savedAtts, ...prev]);
        }

        setFamilies(prev => [...prev, { ...fam, children: savedKids }]);
        logActivity({
          user: currentUser,
          actionType: 'إضافة_أسرة_مستترة',
          targetTable: 'pastoral_families',
          targetId: fam.id,
          description: `أضاف أسرة في خدمة الأسر المستترة: ${head_name}`
        });
        await saveConfidential(fam.id);
        setFamForm(makeEmptyFamily());
        setConfForm(emptyConfidential());
        setTab('list');
        alert('تم حفظ الأسرة وبحث الحالة بنجاح ✅ (لا يمكن التعديل أو المسح بعد الآن إلا بالرجوع للأب الكاهن أو الأدمن)');
      }

      if (onRefresh) await onRefresh();
    } catch (err) {
      const m = String(err.message || '');
      alert(/column|schema cache/i.test(m)
        ? 'تعذر الحفظ: قاعدة البيانات ناقصها أعمدة جديدة. شغّل ملف family_fields.sql في Supabase (SQL Editor) مرة واحدة وجرّب تاني.\n\n' + m
        : 'تعذر حفظ البيانات: ' + m);
    } finally {
      setSaving(false);
    }
  };

  const openEditForAuthorized = (f) => {
    if (!canEditOrDelete) {
      alert('🔒 التعديل متاح للأب الكاهن أو السوبر أدمن فقط.');
      return;
    }
    setEditingFamId(f.id);
    const hParts = (f.head_name || '').split(' ');
    const sParts = (f.spouse_full_name || '').split(' ');
    setFamForm({
      ...makeEmptyFamily(),
      ...f,
      head_first: f.head_first || hParts[0] || '',
      head_second: f.head_second || hParts[1] || '',
      head_third: f.head_third || hParts[2] || '',
      head_fourth: f.head_fourth || hParts.slice(3).join(' ') || '',
      spouse_first: f.spouse_first || sParts[0] || '',
      spouse_second: f.spouse_second || sParts[1] || '',
      spouse_third: f.spouse_third || sParts[2] || '',
      spouse_fourth: f.spouse_fourth || sParts.slice(3).join(' ') || '',
      ...Object.fromEntries(ALL_FIELDS.map(fd => [fd.key, f[fd.key] === null || f[fd.key] === undefined ? (fd.key === 'housing' ? 'إيجار جديد' : '') : f[fd.key]])),
      children: f.children || [],
      pendingAttachments: []
    });
    {
      const c = confMap[String(f.id)];
      setConfForm(c ? { linked_user_id: c.linked_user_id || '', care_profile: { ...emptyConfidential().care_profile, ...(c.care_profile || {}) } } : emptyConfidential());
    }
    setTab('add');
  };

  const handleDeleteForAuthorized = async (f) => {
    if (!canEditOrDelete) {
      alert('🔒 الحذف متاح للأب الكاهن أو السوبر أدمن فقط.');
      return;
    }
    if (!confirm(`هل أنت متأكد من حذف ملف الأسرة (${f.head_name}) نهائياً؟`)) return;
    const { error } = await supabase.from('pastoral_families').delete().eq('id', f.id);
    if (error) return alert('تعذر الحذف: ' + error.message);
    setFamilies(prev => prev.filter(x => x.id !== f.id));
    logActivity({
      user: currentUser,
      actionType: 'حذف_أسرة_مستترة',
      targetTable: 'pastoral_families',
      targetId: f.id,
      description: `حذف ملف الأسرة: ${f.head_name}`
    });
    if (onRefresh) await onRefresh();
  };

  const handleSubmitEditOrDeleteRequest = async (e) => {
    e.preventDefault();
    if (!requestModalFamily || !requestDetails.trim()) return;
    setSendingRequest(true);
    try {
      const targetPriestId = requestModalFamily.priest_id || priestsList[0]?.id || currentUser.id;
      const meta = {
        family_id: requestModalFamily.id,
        case_number: requestModalFamily.case_number,
        family_name: requestModalFamily.head_name,
        request_type: requestType,
        details: requestDetails.trim(),
        requested_by_id: currentUser.id,
        requested_by_name: currentUser.full_name,
        status: 'pending'
      };
      const { data, error } = await supabase
        .from('church_notifications')
        .insert([{
          user_id: targetPriestId,
          title: requestType === 'delete'
            ? `🗑️ طلب حذف أسرة مستترة: ${requestModalFamily.head_name}`
            : `✏️ طلب تعديل أسرة مستترة: ${requestModalFamily.head_name}`,
          message: JSON.stringify(meta),
          type: 'hidden_family_edit_request',
          reference_id: requestModalFamily.id,
          is_read: false
        }])
        .select()
        .single();

      if (error) throw new Error(error.message);
      if (data) {
        setEditRequests(prev => [{ id: data.id, is_read: false, created_at: data.created_at, ...meta }, ...prev]);
      }
      setRequestModalFamily(null);
      setRequestDetails('');
      alert('تم إرسال طلبك للأب الكاهن وإدارة الكنيسة بنجاح ✅');
    } catch (err) {
      alert('تعذر إرسال الطلب: ' + err.message);
    } finally {
      setSendingRequest(false);
    }
  };

  const handleMarkRequestHandled = async (req, newStatus = 'done') => {
    if (!canEditOrDelete) return;
    const { id, is_read, created_at, ...meta } = req;
    const nextMeta = { ...meta, status: newStatus };
    const { error } = await supabase
      .from('church_notifications')
      .update({ is_read: true, message: JSON.stringify(nextMeta) })
      .eq('id', req.id);
    if (!error) {
      setEditRequests(prev => prev.map(r => (r.id === req.id ? { ...r, is_read: true, status: newStatus } : r)));
    }
  };

  const filteredFamilies = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return families.filter(f => {
      if (catFilter !== 'all' && f.poverty_level !== catFilter) return false;
      if (needFilter !== 'all' && !confMap[String(f.id)]?.care_profile?.needs?.[needFilter]?.on) return false;
      if (!q) return true;
      return (
        String(f.case_number || '') === searchQ.trim() ||
        `${f.head_name || ''} ${f.phone || ''} ${f.area || ''} ${f.job || ''} ${f.spouse_full_name || ''}`
          .toLowerCase()
          .includes(q)
      );
    });
  }, [families, catFilter, searchQ, needFilter, confMap]);


  const sortedFamilies = useMemo(() => {
    const arr = [...filteredFamilies];
    if (sortBy === 'aid') arr.sort((a, b) => (Number(b.monthly_aid_amount) || 0) - (Number(a.monthly_aid_amount) || 0));
    else if (sortBy === 'name') arr.sort((a, b) => String(a.head_name || '').localeCompare(String(b.head_name || ''), 'ar'));
    else arr.sort((a, b) => (Number(a.case_number) || 0) - (Number(b.case_number) || 0));
    return arr;
  }, [filteredFamilies, sortBy]);

  const totals = useMemo(() => ({
    families: filteredFamilies.length,
    kids: filteredFamilies.reduce((s, f) => s + (f.children || []).length, 0),
    expenses: filteredFamilies.reduce((s, f) => s + (Number(f.monthly_expenses) || 0), 0),
    aid: filteredFamilies.reduce((s, f) => s + (Number(f.monthly_aid_amount) || 0), 0)
  }), [filteredFamilies]);

  const sheetCols = () => buildColumns({
    priestsList,
    attachments: familyAttachments,
    confidential: canSeeConfidential && includeConf ? confMap : null,
    users, needTypes: NEED_TYPES, needLevels: NEED_LEVELS
  });
  const filterNote = () => [catFilter !== 'all' ? `التصنيف: ${catFilter}` : '', searchQ.trim() ? `بحث: ${searchQ.trim()}` : '', needFilter !== 'all' ? `احتياج: ${NEED_TYPES.find(t => t.key === needFilter)?.label}` : ''].filter(Boolean).join(' • ');
  const handlePrintSheet = () => {
    if (sortedFamilies.length === 0) return alert('لا توجد أسر للطباعة.');
    printFamiliesSheet(sortedFamilies, sheetCols(), { filterNote: filterNote(), confidential: canSeeConfidential && includeConf });
  };
  const handleExportExcel = () => {
    if (sortedFamilies.length === 0) return alert('لا توجد أسر للتصدير.');
    exportCsv(sortedFamilies, sheetCols(), `الاسر_المستترة_${new Date().toISOString().slice(0, 10)}.csv`);
  };
  const handlePrintOne = (f) => {
    const c = canSeeConfidential ? confMap[String(f.id)] : null;
    printFamilyFile(f, {
      attachments: familyAttachments.filter(a => a.family_id === f.id),
      priestName: priestsList.find(pr => pr.id === f.priest_id)?.full_name || '',
      confidential: c || null,
      linkedName: c?.linked_user_id ? users.find(u => u.id === c.linked_user_id)?.full_name || '' : '',
      needTypes: NEED_TYPES, needLevels: NEED_LEVELS
    });
  };
  const levelStyle = (name = '') => {
    if (name.includes('إخوة')) return { bar: 'bg-rose-500', badge: 'bg-rose-100 text-rose-800', ring: 'border-rose-200' };
    if (name.includes('مستتر')) return { bar: 'bg-amber-500', badge: 'bg-amber-100 text-amber-900', ring: 'border-amber-200' };
    if (name.includes('متوسط')) return { bar: 'bg-orange-400', badge: 'bg-orange-100 text-orange-900', ring: 'border-orange-200' };
    if (name.includes('مستقر')) return { bar: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-900', ring: 'border-emerald-200' };
    return { bar: 'bg-slate-400', badge: 'bg-slate-100 text-slate-800', ring: 'border-slate-200' };
  };

  const ageNow = (v) => {
    if (!v) return '';
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return '';
    const t = new Date();
    let a = t.getFullYear() - d.getFullYear();
    if (t < new Date(t.getFullYear(), d.getMonth(), d.getDate())) a -= 1;
    return a;
  };
  const expenseSum = () => ['exp_rent', 'exp_utilities', 'exp_food', 'exp_medical', 'exp_education', 'exp_debts']
    .reduce((s, k) => s + (Number(famForm[k]) || 0), 0);

  const renderFamilySection = (sec, bare = false) => (
    <div className={bare ? 'space-y-2' : `p-3 rounded-2xl border space-y-2 ${sec.tone}`}>
      {!bare && <strong className="block text-gray-900">{sec.title}</strong>}
      <div className={`grid grid-cols-2 ${sec.cols} gap-2.5`}>
        {sec.fields.map(fd => {
          const val = famForm[fd.key] ?? '';
          const cls = `w-full p-2.5 border rounded-xl bg-white font-normal ${fd.ltr ? 'text-left' : ''}`;
          const onCh = (v) => setFamForm(prev => {
            const next = { ...prev, [fd.key]: v };
            if (fd.key === 'monthly_aid_amount') next.needs_monthly_aid = Number(v) > 0;
            return next;
          });
          return (
            <div key={fd.key} className={fd.span === 2 ? 'col-span-2' : ''}>
              <label className="block mb-1 text-[11px] text-gray-600">
                {fd.label}{fd.required ? ' *' : ''}
                {fd.ageOf && val && ageNow(val) !== '' && <span className="mr-1 text-emerald-700">({ageNow(val)} سنة)</span>}
              </label>
              {fd.type === 'select' ? (
                <select className={cls} value={val} onChange={e => onCh(e.target.value)}>
                  <option value="">— اختر —</option>
                  {fd.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : fd.type === 'textarea' ? (
                <textarea rows="3" className={cls} value={val} onChange={e => onCh(e.target.value)} />
              ) : (
                <input
                  type={fd.type === 'tel' ? 'tel' : fd.type}
                  min={fd.type === 'number' ? 0 : undefined}
                  maxLength={fd.maxLength}
                  required={fd.required}
                  inputMode={fd.type === 'number' || fd.maxLength ? 'numeric' : undefined}
                  className={cls}
                  value={val}
                  onChange={e => onCh(e.target.value)}
                />
              )}
              {fd.total && (
                <button type="button" onClick={() => onCh(String(expenseSum()))} className="mt-1 text-[10px] font-black text-amber-800 underline cursor-pointer">
                  احسب من البنود ({expenseSum().toLocaleString('en-US')})
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const pendingRequestsCount = editRequests.filter(r => r.status !== 'done').length;

  return (
    <div className="space-y-3 text-xs md:text-sm" dir="rtl">
      {/* هيدر وتنبيه الصلاحية */}
      <div className="app-hero bg-linear-to-r from-[#5c1319] to-[#7a1c24] text-white p-4 sm:p-5 rounded-3xl flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-lg font-black text-amber-200 flex items-center gap-2">
            🕊️ خدمة الأسر المستترة — بحث الحالة والرعاية
          </h2>
          <p className="text-xs text-white/85 mt-1">
            {canEditOrDelete
              ? 'صلاحية كاملة (الأب الكاهن / السوبر أدمن): إضافة وتعديل وحذف ومراجعة طلبات الخدام'
              : 'صلاحية خادم الأسر المستترة: إضافة وبحث الحالة فقط — التعديل والحذف يتم بالرجوع للأب الكاهن أو الأدمن'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!canEditOrDelete && (
            <span className="px-3 py-1.5 bg-amber-400/20 border border-amber-300/40 text-amber-200 rounded-xl text-xs font-black flex items-center gap-1">
              <Lock size={13} /> الإضافة مفتوحة • التعديل والحذف مقفول
            </span>
          )}
        </div>
      </div>

      {/* شريط التابات */}
      <div className="bg-white p-2 rounded-2xl border shadow-2xs flex items-center gap-1.5 overflow-x-auto font-black text-xs">
        <button
          type="button"
          onClick={() => setTab('list')}
          className={`px-4 py-2 rounded-xl shrink-0 cursor-pointer flex items-center gap-1.5 ${
            tab === 'list' ? 'bg-[#7a1c24] text-white' : 'bg-gray-50 hover:bg-gray-100 text-gray-700'
          }`}
        >
          <Layers size={14} /> سجل الأسر ({families.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setEditingFamId(null);
            setFamForm(makeEmptyFamily());
            setConfForm(emptyConfidential());
            setTab('add');
          }}
          className={`px-4 py-2 rounded-xl shrink-0 cursor-pointer flex items-center gap-1.5 ${
            tab === 'add' ? 'bg-[#7a1c24] text-white' : 'bg-gray-50 hover:bg-gray-100 text-gray-700'
          }`}
        >
          <UserPlus size={14} /> {editingFamId ? 'تعديل أسرة' : '+ إضافة أسرة وبحث حالة'}
        </button>

        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`px-4 py-2 rounded-xl shrink-0 cursor-pointer flex items-center gap-1.5 ${
            tab === 'requests' ? 'bg-[#7a1c24] text-white' : 'bg-gray-50 hover:bg-gray-100 text-gray-700'
          }`}
        >
          <ShieldAlert size={14} /> طلبات التعديل والحذف
          {pendingRequestsCount > 0 && (
            <span className="px-1.5 py-0.5 bg-red-600 text-white rounded-full text-[10px]">{pendingRequestsCount}</span>
          )}
        </button>
      </div>

      {/* محتوى الشاشة داخل Scroll منظم */}
      <div className="max-h-[calc(100dvh-255px)] overflow-y-auto pr-1 space-y-3">
        {tab === 'list' && (
          <div className="space-y-3">
            {/* ملخص الأرقام */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {[
                { l: 'عدد الأسر', v: totals.families, c: 'from-[#7a1c24] to-[#5c1319]', i: '🏠' },
                { l: 'عدد الأبناء', v: totals.kids, c: 'from-indigo-600 to-indigo-800', i: '🧒' },
                { l: 'مصاريف الشهر (ج.م)', v: totals.expenses.toLocaleString('en-US'), c: 'from-slate-600 to-slate-800', i: '🧾' },
                { l: 'الدعم المطلوب (ج.م)', v: totals.aid.toLocaleString('en-US'), c: 'from-amber-600 to-amber-800', i: '🤝' }
              ].map(t => (
                <div key={t.l} className={`bg-linear-to-br ${t.c} text-white rounded-2xl p-3 shadow-sm`}>
                  <div className="text-[11px] font-bold text-white/80 flex items-center gap-1">{t.i} {t.l}</div>
                  <div className="text-xl md:text-2xl font-black mt-0.5">{t.v}</div>
                </div>
              ))}
            </div>

            {/* بحث وفلاتر وأدوات */}
            <div className="bg-white p-3 rounded-2xl border shadow-2xs space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-52">
                  <Search size={14} className="absolute right-3 top-3 text-gray-400" />
                  <input
                    placeholder="ابحث برقم الحالة أو الاسم أو التليفون أو المنطقة..."
                    className="w-full pr-8 pl-3 py-2 bg-[#fbfaf7] border rounded-xl text-xs outline-none focus:border-[#7a1c24]"
                    value={searchQ}
                    onChange={e => setSearchQ(e.target.value)}
                  />
                </div>
                <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="px-2.5 py-2 border rounded-xl bg-white text-xs font-bold">
                  <option value="case">ترتيب: رقم الحالة</option>
                  <option value="name">ترتيب: الاسم</option>
                  <option value="aid">ترتيب: الأكثر احتياجًا للدعم</option>
                </select>
                <div className="flex rounded-xl border overflow-hidden">
                  <button type="button" onClick={() => setViewMode('cards')} className={`px-3 py-2 text-xs font-black flex items-center gap-1 cursor-pointer ${viewMode === 'cards' ? 'bg-[#7a1c24] text-white' : 'bg-white text-gray-700'}`}><LayoutGrid size={13} /> بطاقات</button>
                  <button type="button" onClick={() => setViewMode('table')} className={`px-3 py-2 text-xs font-black flex items-center gap-1 cursor-pointer ${viewMode === 'table' ? 'bg-[#7a1c24] text-white' : 'bg-white text-gray-700'}`}><Table2 size={13} /> جدول</button>
                </div>
              </div>

              {/* كروت الفئات: اضغط على كارت يفتح تفاصيله وتاباته */}
              {(() => {
                const DESC = {
                  'حالة مستترة': 'أسر محتاجة لا تطلب ولا تُظهر احتياجها، وتُخدم بسرية تامة بواسطة الخدام المسؤولين.',
                  'إخوة الرب (مفتقرة جداً)': 'أسر شديدة الاحتياج تحتاج دعماً عاجلاً ومنتظماً (غذاء، علاج، سكن).',
                  'متوسطة الاحتياج': 'أسر تغطي جزءاً من احتياجها وتحتاج دعماً جزئياً أو في مواسم محددة.',
                  'مستقرة': 'أسر مستقرة حالياً، تُتابع دورياً فقط للاطمئنان.'
                };
                const COLORS = ['#7a1c24', '#a8404b', '#9a6b12', '#2f6b4f'];
                const sum = (arr, k) => arr.reduce((t, f) => t + (Number(f[k]) || 0), 0);
                const cards = [{ id: 'all', name: 'all', label: 'كل الأسر', icon: '📋', list: families }, ...categoryNames.map(c => ({ id: c.id, name: c.name, label: c.name, icon: c.icon, list: families.filter(f => f.poverty_level === c.name) }))];
                const cur = cards.find(c => c.name === catFilter) || cards[0];
                const panelTabs = [{ id: 'ov', t: 'نظرة عامة' }, { id: 'fam', t: 'الأسر' }, ...(canSeeConfidential ? [{ id: 'needs', t: 'الاحتياجات' }] : []), { id: 'aid', t: 'الدعم المالي' }];
                const tabId = panelTabs.some(x => x.id === catTab) ? catTab : 'ov';
                return (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
                      {cards.map((c, i) => {
                        const on = cur.name === c.name;
                        return (
                          <button key={c.id} type="button" onClick={() => { setCatFilter(c.name); setCatTab('ov'); }}
                            className={`p-3 rounded-2xl border-2 text-right cursor-pointer transition flex items-center gap-2.5 ${on ? 'text-white border-[#7a1c24] shadow-lg' : 'bg-white border-gray-200 hover:bg-[#f9ecee]'}`}
                            style={on ? { background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' } : undefined}>
                            <span className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shadow shrink-0" style={{ background: 'var(--ui-icon-bg, linear-gradient(135deg,#f0cf7a,#c8962e))', color: 'var(--ui-icon-fg, #4a0e13)', borderRadius: 'var(--ui-icon-radius, 0.75rem)', border: 'var(--ui-icon-border, none)', boxShadow: 'var(--ui-icon-shadow, none)' }}>{c.icon}</span>
                            <span className="min-w-0">
                              <strong className="block text-xs leading-tight">{c.label}</strong>
                              <span className={`text-[11px] ${on ? 'text-white/80' : 'text-gray-500'}`}>{c.list.length} أسرة</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="rounded-3xl border border-[#e8c9cd] bg-[#fffdfa] overflow-hidden">
                      <div className="px-4 py-2.5 flex items-center gap-2 text-white" style={{ background: 'var(--ui-sel-bg, linear-gradient(to left,#7a1c24,#a8404b))' }}>
                        <span className="text-lg">{cur.icon}</span><strong className="text-sm">{cur.label}</strong>
                        <span className="text-[11px] text-white/80 mr-auto">{cur.list.length} أسرة • {cur.list.reduce((t, f) => t + (f.children || []).length, 0)} ابن/ابنة</span>
                      </div>
                      <div className="flex gap-1.5 p-2 border-b bg-white overflow-x-auto">
                        {panelTabs.map(x => (
                          <button key={x.id} type="button" onClick={() => setCatTab(x.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black shrink-0 cursor-pointer ${tabId === x.id ? 'bg-[#7a1c24] text-white' : 'bg-gray-100 text-gray-700'}`}>{x.t}</button>
                        ))}
                      </div>
                      <div className="p-3 text-xs font-bold">
                        {tabId === 'ov' && (
                          <div className="space-y-2.5">
                            <p className="text-gray-600 leading-relaxed">{cur.name === 'all' ? 'كل الأسر المسجلة في الخدمة. اختر فئة من الكروت أعلاه لتظهر تفاصيلها.' : (DESC[cur.name] || 'فئة مخصصة من إعدادات الخدمة.')}</p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {[['الأسر', cur.list.length, 'bg-[#f9ecee] text-[#7a1c24]'], ['الأبناء', cur.list.reduce((t, f) => t + (f.children || []).length, 0), 'bg-indigo-50 text-indigo-900'], ['المصروفات الشهرية', sum(cur.list, 'monthly_expenses') + ' ج.م', 'bg-gray-100 text-gray-800'], ['الدعم الشهري', sum(cur.list, 'monthly_aid_amount') + ' ج.م', 'bg-emerald-50 text-emerald-900']].map(([l, v, c]) => (
                                <div key={l} className={`p-2.5 rounded-2xl ${c}`}><div className="text-[10px] opacity-70">{l}</div><div className="text-base font-black">{v}</div></div>
                              ))}
                            </div>
                          </div>
                        )}
                        {tabId === 'fam' && (
                          cur.list.length === 0 ? <div className="text-gray-400 py-4 text-center">لا توجد أسر في هذه الفئة.</div> : (
                            <div className="grid sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto">
                              {cur.list.map(f => (
                                <button key={f.id} type="button" onClick={() => setInspectFamily(f)} className="p-2.5 rounded-2xl border bg-white hover:bg-[#f9ecee] text-right cursor-pointer flex items-center gap-2">
                                  <span className="px-2 py-0.5 bg-gray-900 text-white rounded-lg text-[10px] font-black">#{f.case_number}</span>
                                  <span className="truncate flex-1">{f.head_name || '—'}</span>
                                  <span className="text-[10px] text-gray-500 truncate">{f.area || ''}</span>
                                </button>
                              ))}
                            </div>
                          )
                        )}
                        {tabId === 'needs' && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {NEED_TYPES.map(t => {
                              const n = cur.list.filter(f => confMap[String(f.id)]?.care_profile?.needs?.[t.key]?.on).length;
                              return (
                                <button key={t.key} type="button" onClick={() => { setNeedFilter(needFilter === t.key ? 'all' : t.key); }}
                                  className={`p-2.5 rounded-2xl border text-right cursor-pointer ${needFilter === t.key ? 'bg-purple-900 text-white border-purple-900' : 'bg-white hover:bg-purple-50'}`}>
                                  <div className="text-lg">{t.icon}</div><div className="text-[11px]">{t.label}</div><div className="font-black">{n}</div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {tabId === 'aid' && (
                          <div className="space-y-1.5 max-h-72 overflow-y-auto">
                            {[...cur.list].sort((x, y) => (Number(y.monthly_aid_amount) || 0) - (Number(x.monthly_aid_amount) || 0)).map(f => (
                              <div key={f.id} className="flex items-center gap-2 p-2 rounded-xl bg-white border">
                                <span className="px-2 py-0.5 bg-gray-900 text-white rounded-lg text-[10px] font-black">#{f.case_number}</span>
                                <span className="truncate flex-1">{f.head_name || '—'}</span>
                                <span className="text-[11px] text-gray-500">مصروفات {Number(f.monthly_expenses) || 0}</span>
                                <span className="text-emerald-800 font-black">{Number(f.monthly_aid_amount) || 0} ج.م</span>
                              </div>
                            ))}
                            {cur.list.length === 0 && <div className="text-gray-400 py-4 text-center">لا توجد بيانات.</div>}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                );
              })()}

              {canSeeConfidential && (
                <div className="flex gap-2 overflow-x-auto pb-0.5">
                  <button type="button" onClick={() => setNeedFilter('all')} className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-[11px] font-black border cursor-pointer ${needFilter === 'all' ? 'bg-purple-900 text-white border-purple-900' : 'bg-white text-gray-700'}`}>كل الاحتياجات</button>
                  {NEED_TYPES.map(t => {
                    const n = families.filter(f => confMap[String(f.id)]?.care_profile?.needs?.[t.key]?.on).length;
                    return <button key={t.key} type="button" onClick={() => setNeedFilter(t.key)} className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-[11px] font-black border cursor-pointer ${needFilter === t.key ? 'bg-purple-900 text-white border-purple-900' : 'bg-white text-gray-700'}`}>{t.icon} {t.label} ({n})</button>;
                  })}
                </div>
              )}

              {/* الطباعة والتصدير */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                <button type="button" onClick={handlePrintSheet} className="px-4 py-2 bg-[#7a1c24] hover:bg-[#5c1319] text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm">
                  <Printer size={14} /> طباعة الشيت كامل (PDF)
                </button>
                <button type="button" onClick={handleExportExcel} className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm">
                  <FileSpreadsheet size={14} /> تصدير Excel
                </button>
                {canSeeConfidential && (
                  <label className="flex items-center gap-1.5 text-[11px] font-black text-purple-900 bg-purple-50 border border-purple-200 rounded-xl px-3 py-2 cursor-pointer">
                    <input type="checkbox" checked={includeConf} onChange={e => setIncludeConf(e.target.checked)} />
                    🔒 إضافة أعمدة الملف السري للطباعة والتصدير
                  </label>
                )}
                <span className="text-[11px] text-gray-500 font-bold mr-auto">يطبع/يصدّر الأسر الظاهرة حاليًا ({sortedFamilies.length}) بحسب البحث والفلتر.</span>
              </div>
            </div>

            {loading ? (
              <div className="bg-white p-8 rounded-3xl border text-center text-gray-500 font-bold">جاري التحميل...</div>
            ) : sortedFamilies.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl border text-center text-gray-400 font-bold">
                <div className="text-4xl mb-2">🕊️</div>
                لا توجد أسر مطابقة للبحث الحالي
              </div>
            ) : viewMode === 'table' ? (
              <div className="bg-white rounded-2xl border shadow-2xs overflow-auto max-h-[62dvh]">
                <table className="w-full text-right border-collapse text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-[#7a1c24] text-white font-black">
                      {['#', 'الاسم', 'التليفون', 'المنطقة', 'العمل', 'الزوج/ة', 'التصنيف', 'مصاريف', 'دعم', 'أبناء', ''].map(h => <th key={h} className="p-2.5 whitespace-nowrap">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedFamilies.map((f, i) => (
                      <tr key={f.id} className={`border-b ${i % 2 ? 'bg-[#fbfaf7]' : 'bg-white'} hover:bg-amber-50/50`}>
                        <td className="p-2.5 font-black text-[#7a1c24]">#{f.case_number}</td>
                        <td className="p-2.5 font-black whitespace-nowrap">{f.head_name}</td>
                        <td className="p-2.5 whitespace-nowrap">{f.phone || '—'}</td>
                        <td className="p-2.5">{f.area || '—'}</td>
                        <td className="p-2.5">{f.job || '—'}</td>
                        <td className="p-2.5">{f.spouse_full_name || '—'}</td>
                        <td className="p-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-black whitespace-nowrap ${levelStyle(f.poverty_level).badge}`}>{f.poverty_level}</span></td>
                        <td className="p-2.5 whitespace-nowrap">{(Number(f.monthly_expenses) || 0).toLocaleString('en-US')}</td>
                        <td className="p-2.5 font-black text-red-700 whitespace-nowrap">{(Number(f.monthly_aid_amount) || 0).toLocaleString('en-US')}</td>
                        <td className="p-2.5 text-center">{(f.children || []).length}</td>
                        <td className="p-2.5"><button type="button" onClick={() => setInspectFamily(f)} className="px-2.5 py-1 bg-indigo-50 text-indigo-900 rounded-lg font-bold cursor-pointer">فتح</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {sortedFamilies.map(f => {
                  const famAtts = familyAttachments.filter(a => a.family_id === f.id);
                  const assignedPriest = priestsList.find(p => p.id === f.priest_id);
                  const ls = levelStyle(f.poverty_level);
                  const kids = f.children || [];
                  const c = canSeeConfidential ? confMap[String(f.id)] : null;
                  const needs = Object.entries(c?.care_profile?.needs || {}).filter(([, v]) => v?.on);
                  const linked = c?.linked_user_id ? users.find(u => u.id === c.linked_user_id) : null;
                  return (
                    <div key={f.id} className={`relative bg-white rounded-3xl border ${ls.ring} shadow-sm hover:shadow-md transition overflow-hidden`}>
                      <div className={`absolute top-0 bottom-0 right-0 w-1.5 ${ls.bar}`} />
                      <div className="p-4 pr-5 space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-linear-to-br from-[#7a1c24] to-[#5c1319] text-amber-200 flex items-center justify-center text-lg font-black shrink-0 shadow-sm">
                            {(f.head_name || '؟').trim().charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <strong className="text-base text-gray-900 leading-tight">{f.head_name}</strong>
                              <span className="px-2 py-0.5 bg-gray-900 text-white rounded-lg text-[10px] font-black">#{f.case_number}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${ls.badge}`}>{f.poverty_level}</span>
                              {assignedPriest && <span className="px-2.5 py-0.5 bg-amber-50 border border-amber-200 text-amber-950 rounded-full text-[10px] font-bold">✝ {assignedPriest.full_name}</span>}
                              {f.housing && <span className="px-2.5 py-0.5 bg-slate-50 border text-slate-700 rounded-full text-[10px] font-bold">🏠 {f.housing}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11.5px] text-gray-700 font-bold">
                          <div className="flex items-center gap-1.5 truncate"><span>📞</span><span dir="ltr" className="truncate">{f.phone || '—'}</span></div>
                          <div className="flex items-center gap-1.5 truncate"><span>📍</span><span className="truncate">{f.area || '—'}</span></div>
                          <div className="flex items-center gap-1.5 truncate"><span>💼</span><span className="truncate">{f.job || '—'}{f.dob ? ` • ${ageFromDob(f.dob)} سنة` : ''}</span></div>
                          <div className="flex items-center gap-1.5 truncate"><span>💍</span><span className="truncate">{f.spouse_full_name || '—'}</span></div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div className="rounded-2xl bg-slate-50 border p-2 text-center"><div className="text-[10px] text-gray-500 font-bold">مصاريف الشهر</div><div className="text-sm font-black text-gray-900">{(Number(f.monthly_expenses) || 0).toLocaleString('en-US')}<span className="text-[10px] font-bold text-gray-500"> ج.م</span></div></div>
                          <div className="rounded-2xl bg-red-50 border border-red-100 p-2 text-center"><div className="text-[10px] text-red-600 font-bold">الدعم المطلوب</div><div className="text-sm font-black text-red-700">{(Number(f.monthly_aid_amount) || 0).toLocaleString('en-US')}<span className="text-[10px] font-bold"> ج.م</span></div></div>
                          <div className="rounded-2xl bg-indigo-50 border border-indigo-100 p-2 text-center"><div className="text-[10px] text-indigo-600 font-bold">الأبناء</div><div className="text-sm font-black text-indigo-900">{kids.length}</div></div>
                        </div>

                        {(f.house_needs || f.case_notes) && (
                          <div className="text-[11.5px] bg-[#fbfaf7] border rounded-2xl px-3 py-2 text-gray-700 leading-relaxed">
                            <span className="text-gray-500 font-black">احتياجات البيت: </span>{f.house_needs || f.case_notes}
                          </div>
                        )}

                        {kids.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {kids.slice(0, 6).map((k, i) => (
                              <span key={i} className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${k.has_disability ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                                {k.child_name}{ageFromDob(k.dob) !== '' ? ` • ${ageFromDob(k.dob)}` : ''}{k.has_disability ? ' ⚠️' : ''}
                              </span>
                            ))}
                            {kids.length > 6 && <span className="px-2 py-0.5 text-[10px] font-bold text-gray-500">+{kids.length - 6}</span>}
                          </div>
                        )}

                        {(needs.length > 0 || linked) && (
                          <div className="flex flex-wrap gap-1.5 p-2 rounded-2xl bg-purple-50/70 border border-purple-200">
                            <span className="text-[10px] font-black text-purple-900 flex items-center gap-1"><Lock size={10} /> سري:</span>
                            {needs.map(([k, v]) => {
                              const t = NEED_TYPES.find(x => x.key === k);
                              const lv = NEED_LEVELS.find(x => x.id === v.level) || NEED_LEVELS[0];
                              return <span key={k} className={`px-2 py-0.5 rounded-full text-[10px] font-black ${lv.cls}`}>{t?.icon} {t?.label} • {lv.label}</span>;
                            })}
                            {linked && <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-900">🔗 {linked.full_name}{linked.detailed_stage ? ` (${linked.detailed_stage})` : ''}</span>}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1.5 pt-2 border-t">
                          <button type="button" onClick={() => setInspectFamily(f)} className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer">
                            <Paperclip size={13} /> التفاصيل والمرفقات ({famAtts.length})
                          </button>
                          <button type="button" onClick={() => handlePrintOne(f)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer">
                            <Printer size={13} /> طباعة الملف
                          </button>
                          {canEditOrDelete ? (
                            <>
                              <button type="button" onClick={() => openEditForAuthorized(f)} className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer">
                                <Edit3 size={13} /> تعديل
                              </button>
                              <button type="button" onClick={() => handleDeleteForAuthorized(f)} className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer mr-auto">
                                <Trash2 size={13} /> حذف
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => { setRequestModalFamily(f); setRequestType('edit'); setRequestDetails(''); }}
                              className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-xl font-black text-xs flex items-center gap-1 cursor-pointer mr-auto"
                              title="لا يمكن للخادم التعديل أو المسح مباشرة؛ أرسل طلباً للأب الكاهن أو الأدمن"
                            >
                              <Lock size={12} /> طلب تعديل / حذف
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'add' && (
          <form onSubmit={handleSaveFamily} className="bg-white p-5 rounded-3xl border space-y-3 font-bold text-xs">
            <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-2.5">
              <h3 className="text-sm md:text-base font-black text-[#7a1c24]">
                {editingFamId ? '✏️ تعديل ملف الأسرة (صلاحية الكاهن/الأدمن)' : '+ إضافة أسرة وبحث حالة (خدمة الأسر المستترة)'}
              </h3>
              {!canEditOrDelete && (
                <span className="px-3 py-1 bg-amber-50 border border-amber-300 text-amber-950 rounded-xl text-[11px]">
                  ⚠️ راجع البيانات جيداً قبل الحفظ — بعد الحفظ يُقفل التعديل والحذف إلا بالرجوع للكاهن أو الأدمن
                </span>
              )}
            </div>

            {priestsList.length > 0 && (
              <div>
                <label className="block mb-1 text-gray-700">الأب الكاهن المسؤول عن الأسرة:</label>
                <select
                  className="w-full sm:max-w-sm p-2.5 border rounded-xl bg-[#fbfaf7]"
                  value={famForm.priest_id || (isPriest ? currentUser.id : priestsList[0]?.id || '')}
                  onChange={e => setFamForm({ ...famForm, priest_id: e.target.value })}
                >
                  {priestsList.map(p => (
                    <option key={p.id} value={p.id}>{p.full_name}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block mb-1 text-[#7a1c24]">الاسم الرباعي لرب الأسرة *</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <input required placeholder="الاسم الأول *" className="p-2.5 border rounded-xl" value={famForm.head_first} onChange={e => setFamForm({ ...famForm, head_first: e.target.value })} />
                <input required placeholder="الثاني *" className="p-2.5 border rounded-xl" value={famForm.head_second} onChange={e => setFamForm({ ...famForm, head_second: e.target.value })} />
                <input placeholder="الثالث" className="p-2.5 border rounded-xl" value={famForm.head_third} onChange={e => setFamForm({ ...famForm, head_third: e.target.value })} />
                <input placeholder="الرابع" className="p-2.5 border rounded-xl" value={famForm.head_fourth} onChange={e => setFamForm({ ...famForm, head_fourth: e.target.value })} />
              </div>
            </div>

            {renderFamilySection(FAMILY_SECTIONS[0])}

            <div className="space-y-2 bg-pink-50/40 p-3 rounded-2xl border border-pink-100">
              <label className="block text-[#7a1c24]">💍 الاسم الرباعي للزوج / الزوجة</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <input placeholder="الأول" className="p-2.5 border rounded-xl bg-white" value={famForm.spouse_first} onChange={e => setFamForm({ ...famForm, spouse_first: e.target.value })} />
                <input placeholder="الثاني" className="p-2.5 border rounded-xl bg-white" value={famForm.spouse_second} onChange={e => setFamForm({ ...famForm, spouse_second: e.target.value })} />
                <input placeholder="الثالث" className="p-2.5 border rounded-xl bg-white" value={famForm.spouse_third} onChange={e => setFamForm({ ...famForm, spouse_third: e.target.value })} />
                <input placeholder="الرابع" className="p-2.5 border rounded-xl bg-white" value={famForm.spouse_fourth} onChange={e => setFamForm({ ...famForm, spouse_fourth: e.target.value })} />
              </div>
              {renderFamilySection(FAMILY_SECTIONS[1], true)}
            </div>

            <div className="bg-amber-50 p-3 rounded-2xl border space-y-2">
              <span className="block text-amber-950">بيانات الأبناء ({famForm.children.length}):</span>
              <div className="grid md:grid-cols-4 gap-2">
                <input placeholder="اسم الابن" className="p-2 border rounded-xl bg-white" value={tempChild.child_name} onChange={e => setTempChild({ ...tempChild, child_name: e.target.value })} />
                <input type="date" className="p-2 border rounded-xl bg-white" value={tempChild.dob} onChange={e => setTempChild({ ...tempChild, dob: e.target.value })} />
                <input placeholder="المرحلة / الدراسة" className="p-2 border rounded-xl bg-white" value={tempChild.stage} onChange={e => setTempChild({ ...tempChild, stage: e.target.value })} />
                <select className="p-2 border rounded-xl bg-white" value={tempChild.marital_status} onChange={e => setTempChild({ ...tempChild, marital_status: e.target.value })}>
                  <option value="أعزب">أعزب</option>
                  <option value="متزوج">متزوج</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" checked={tempChild.has_disability} onChange={e => setTempChild({ ...tempChild, has_disability: e.target.checked })} />
                  إعاقة / مرض؟
                </label>
                {tempChild.has_disability && (
                  <input placeholder="التفاصيل" className="flex-1 p-2 border rounded-xl bg-white" value={tempChild.disability_details} onChange={e => setTempChild({ ...tempChild, disability_details: e.target.value })} />
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (tempChild.child_name.trim()) {
                      setFamForm(prev => ({ ...prev, children: [...prev.children, tempChild] }));
                      setTempChild({ child_name: '', dob: '', stage: '', marital_status: 'أعزب', has_disability: false, disability_details: '' });
                    }
                  }}
                  className="px-3.5 py-1.5 bg-amber-600 text-white rounded-xl cursor-pointer"
                >
                  + إضافة ابن
                </button>
              </div>
              {famForm.children.map((c, idx) => (
                <div key={idx} className="text-xs bg-white px-2.5 py-1.5 rounded flex justify-between items-center">
                  <span>• {c.child_name} ({c.stage})</span>
                  <button
                    type="button"
                    onClick={() => setFamForm(prev => ({ ...prev, children: prev.children.filter((_, i) => i !== idx) }))}
                    className="text-red-600 cursor-pointer"
                  >
                    حذف
                  </button>
                </div>
              ))}
            </div>

            {renderFamilySection(FAMILY_SECTIONS[2])}

            <div className="space-y-1">
              <label className="block text-gray-700">🏷️ تصنيف الحالة</label>
              <select className="w-full sm:max-w-xs p-2.5 border rounded-xl bg-white" value={famForm.poverty_level} onChange={e => setFamForm({ ...famForm, poverty_level: e.target.value })}>
                {categoryNames.map(cat => <option key={cat.id} value={cat.name}>{cat.name}</option>)}
              </select>
            </div>

            {renderFamilySection(FAMILY_SECTIONS[3])}
            {renderFamilySection(FAMILY_SECTIONS[4])}

            <div className="bg-indigo-50/50 p-3.5 rounded-2xl border border-indigo-200 space-y-2.5">
              <strong className="text-indigo-950 flex items-center gap-1.5">
                <Paperclip size={15} /> مرفقات بحث الحالة (صورة بطاقة / عقد إيجار / تحاليل / إيصالات)
              </strong>
              <div className="flex flex-wrap gap-2 items-center">
                <select className="p-2 border rounded-xl bg-white" value={selectedUploadType} onChange={e => setSelectedUploadType(e.target.value)}>
                  {ATTACHMENT_TYPES.map(at => <option key={at} value={at}>{at}</option>)}
                </select>
                <label className={`px-4 py-2 rounded-xl font-black flex items-center gap-1.5 cursor-pointer ${uploadingAttach ? 'bg-gray-300 text-gray-600' : 'bg-indigo-700 hover:bg-indigo-800 text-white'}`}>
                  <Upload size={14} /> {uploadingAttach ? 'جاري الرفع...' : `رفع (${selectedUploadType})`}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    disabled={uploadingAttach}
                    onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadAttachment(f, selectedUploadType, editingFamId || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {(editingFamId ? familyAttachments.filter(a => a.family_id === editingFamId) : famForm.pendingAttachments).map((att, idx) => (
                <div key={att.id || att.tempId || idx} className="bg-white p-2 rounded-xl border flex justify-between items-center gap-2">
                  <span>{att.attachment_type}: {att.file_name}</span>
                  <a href={att.file_url} target="_blank" rel="noreferrer" className="text-blue-700 flex items-center gap-1"><ExternalLink size={13} /> فتح</a>
                </div>
              ))}
            </div>

            {canSeeConfidential && (
              <div className="p-3.5 rounded-2xl border-2 border-purple-300 bg-purple-50/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm text-purple-950 flex items-center gap-1.5"><Lock size={14} /> الملف السري للحالة</strong>
                  <span className="px-2.5 py-1 bg-purple-900 text-white rounded-full text-[10px] font-black">🔒 يظهر للأب الكاهن فقط</span>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] text-gray-700">🔗 ربط الحالة بشخص من الكنيسة (مخدوم / خادم / موظف)</label>
                  {confForm.linked_user_id ? (
                    <div className="flex flex-wrap items-center gap-2 p-2.5 bg-white border rounded-xl">
                      <strong>{users.find(u => u.id === confForm.linked_user_id)?.full_name || 'شخص مرتبط'}</strong>
                      <span className="text-gray-500 font-normal">{users.find(u => u.id === confForm.linked_user_id)?.detailed_stage || ''}</span>
                      <button type="button" onClick={() => setConfForm(prev => ({ ...prev, linked_user_id: '' }))} className="mr-auto px-2.5 py-1 bg-gray-100 rounded-lg text-[11px] cursor-pointer">إلغاء الربط</button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <input placeholder="ابحث بالاسم أو التليفون..." className="w-full p-2.5 border rounded-xl bg-white" value={linkSearch} onChange={e => setLinkSearch(e.target.value)} />
                      {linkSearch.trim().length >= 2 && (
                        <div className="max-h-40 overflow-y-auto bg-white border rounded-xl divide-y">
                          {users.filter(u => u.role !== 'admin' && `${u.full_name || ''} ${u.phone || ''}`.includes(linkSearch.trim())).slice(0, 8).map(u => (
                            <button key={u.id} type="button" onClick={() => { setConfForm(prev => ({ ...prev, linked_user_id: u.id })); setLinkSearch(''); }} className="w-full text-right px-3 py-2 hover:bg-purple-50 cursor-pointer">
                              {u.full_name} <span className="text-gray-500 font-normal">• {u.detailed_stage || u.role}{u.phone ? ` • ${u.phone}` : ''}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {NEED_TYPES.map(t => {
                    const n = confForm.care_profile?.needs?.[t.key] || { on: false, level: 'normal', details: '' };
                    const setN = (patch) => setConfForm(prev => ({
                      ...prev,
                      care_profile: { ...prev.care_profile, needs: { ...(prev.care_profile?.needs || {}), [t.key]: { ...n, ...patch } } }
                    }));
                    return (
                      <div key={t.key} className={`p-2.5 rounded-xl border-2 space-y-1.5 ${n.on ? 'bg-white border-purple-400' : 'bg-white/60 border-gray-200'}`}>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={Boolean(n.on)} onChange={e => setN({ on: e.target.checked })} />
                          <span className="font-black">{t.icon} {t.label}</span>
                        </label>
                        {n.on && (
                          <>
                            <div className="flex gap-1.5">
                              {NEED_LEVELS.map(lv => (
                                <button key={lv.id} type="button" onClick={() => setN({ level: lv.id })} className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-black cursor-pointer border ${n.level === lv.id ? `${lv.cls} border-current` : 'bg-gray-50 text-gray-600'}`}>{lv.label}</button>
                              ))}
                            </div>
                            <textarea rows="2" placeholder="تفاصيل الاحتياج..." className="w-full p-2 border rounded-lg font-normal" value={n.details || ''} onChange={e => setN({ details: e.target.value })} />
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-gray-700 mb-0.5">📅 موعد المتابعة القادم</label>
                    <input type="date" className="w-full p-2.5 border rounded-xl bg-white" value={confForm.care_profile?.next_followup || ''} onChange={e => setConfForm(prev => ({ ...prev, care_profile: { ...prev.care_profile, next_followup: e.target.value } }))} />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-700 mb-0.5">📝 ملاحظات سرية</label>
                    <textarea rows="2" className="w-full p-2.5 border rounded-xl bg-white font-normal" value={confForm.care_profile?.private_notes || ''} onChange={e => setConfForm(prev => ({ ...prev, care_profile: { ...prev.care_profile, private_notes: e.target.value } }))} />
                  </div>
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-2">
              <input placeholder="احتياجات البيت..." className="w-full p-2.5 border rounded-xl" value={famForm.house_needs} onChange={e => setFamForm({ ...famForm, house_needs: e.target.value })} />
              <input placeholder="ملخص بحث الحالة والملاحظات..." className="w-full p-2.5 border rounded-xl" value={famForm.case_notes} onChange={e => setFamForm({ ...famForm, case_notes: e.target.value })} />
            </div>

            <div className="flex gap-2 pt-1">
              <button type="submit" disabled={saving || uploadingAttach} className="px-6 py-3 bg-[#7a1c24] text-white rounded-xl font-black cursor-pointer shadow">
                {saving ? 'جاري الحفظ...' : editingFamId ? 'حفظ التعديلات' : 'حفظ بيانات الأسرة وبحث الحالة ✅'}
              </button>
              {editingFamId && (
                <button
                  type="button"
                  onClick={() => { setEditingFamId(null); setFamForm(makeEmptyFamily()); setConfForm(emptyConfidential()); setTab('list'); }}
                  className="px-4 py-2 border rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>
        )}

        {tab === 'requests' && (
          <div className="space-y-2.5">
            {editRequests.length === 0 ? (
              <div className="bg-white p-8 rounded-3xl border text-center text-gray-400 font-bold">
                لا توجد طلبات تعديل أو حذف مرسلة حالياً
              </div>
            ) : (
              editRequests.map(req => {
                const targetFam = families.find(f => f.id === req.family_id);
                const isDone = req.status === 'done';
                return (
                  <div key={req.id} className={`p-4 rounded-2xl border flex flex-wrap justify-between items-start gap-3 ${isDone ? 'bg-gray-50 opacity-75' : 'bg-white border-amber-300'}`}>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                          req.request_type === 'delete' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-950'
                        }`}>
                          {req.request_type === 'delete' ? '🗑️ طلب حذف' : '✏️ طلب تعديل'}
                        </span>
                        <strong className="text-sm text-gray-900">
                          {req.family_name} {req.case_number ? `(#${req.case_number})` : ''}
                        </strong>
                        {isDone && (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 rounded-full text-[10px] font-black">
                            ✓ تم التنفيذ
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-700">{req.details}</p>
                      <span className="text-[11px] text-gray-500 block">مُرسل من: {req.requested_by_name}</span>
                    </div>

                    {canEditOrDelete && !isDone && (
                      <div className="flex flex-wrap gap-1.5">
                        {targetFam && req.request_type === 'edit' && (
                          <button
                            type="button"
                            onClick={() => openEditForAuthorized(targetFam)}
                            className="px-3 py-1.5 bg-[#7a1c24] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 size={12} /> فتح وتعديل الأسرة
                          </button>
                        )}
                        {targetFam && req.request_type === 'delete' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteForAuthorized(targetFam)}
                            className="px-3 py-1.5 bg-red-600 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={12} /> حذف الأسرة
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleMarkRequestHandled(req, 'done')}
                          className="px-3 py-1.5 bg-emerald-100 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 size={12} /> تم المراجعة
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* مودال عرض التفاصيل والمرفقات */}
      {inspectFamily && (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-xl p-6 space-y-3 text-xs font-bold max-h-[90dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-base font-black text-[#7a1c24]">
                ملف الأسرة: {inspectFamily.head_name} (#{inspectFamily.case_number})
              </h3>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => handlePrintOne(inspectFamily)} className="px-3 py-1.5 bg-[#7a1c24] text-white rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"><Printer size={13} /> طباعة الملف</button>
                <button type="button" onClick={() => setInspectFamily(null)} className="p-1.5 bg-gray-100 rounded-xl cursor-pointer"><X size={16} /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 bg-[#fbfaf7] p-3 rounded-2xl border">
              <div className="col-span-2">👤 رب الأسرة: {inspectFamily.head_name || '—'}</div>
              <div className="col-span-2">💍 الزوج/الزوجة: {inspectFamily.spouse_full_name || '—'}</div>
              <div className="col-span-2">🏷️ التصنيف: {inspectFamily.poverty_level || '—'}</div>
            </div>
            {FAMILY_SECTIONS.map(sec => (
              <div key={sec.id} className="space-y-1">
                <strong className="text-[#7a1c24] block">{sec.title}</strong>
                <div className="grid grid-cols-2 gap-1.5 bg-[#fbfaf7] p-3 rounded-2xl border font-normal">
                  {sec.fields.map(fd => (
                    <div key={fd.key} className={fd.type === 'textarea' ? 'col-span-2' : ''}>
                      <span className="text-gray-500">{fd.label}: </span>
                      <strong className="text-gray-900">{fmtValue(inspectFamily, fd) || '—'}{fd.ageOf && inspectFamily[fd.key] && ageFromDob(inspectFamily[fd.key]) !== '' ? ` (${ageFromDob(inspectFamily[fd.key])} سنة)` : ''}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {(inspectFamily.children || []).length > 0 && (
              <div className="space-y-1">
                <strong className="text-gray-800 block">الأبناء ({inspectFamily.children.length}):</strong>
                {inspectFamily.children.map((c, idx) => (
                  <div key={idx} className="p-2 bg-amber-50 rounded-xl border border-amber-200">
                    • {c.child_name} {c.stage ? `(${c.stage})` : ''} {c.has_disability ? `• ⚠️ ${c.disability_details}` : ''}
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-1.5">
              <strong className="text-gray-800 block">المرفقات:</strong>
              {familyAttachments.filter(a => a.family_id === inspectFamily.id).length === 0 ? (
                <p className="text-gray-400">لا توجد مرفقات</p>
              ) : (
                familyAttachments.filter(a => a.family_id === inspectFamily.id).map(att => (
                  <div key={att.id} className="p-2.5 bg-gray-50 border rounded-xl flex justify-between items-center">
                    <span>{att.attachment_type}: {att.file_name}</span>
                    <a href={att.file_url} target="_blank" rel="noreferrer" className="px-3 py-1 bg-blue-600 text-white rounded-lg flex items-center gap-1">
                      <Eye size={12} /> فتح
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* مودال طلب تعديل أو حذف للكاهن/الأدمن */}
      {requestModalFamily && (
        <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 space-y-3 text-xs font-bold">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-sm font-black text-[#7a1c24]">📩 طلب تعديل / حذف من الكاهن أو الأدمن</h3>
              <button type="button" onClick={() => setRequestModalFamily(null)} className="p-1 text-gray-500 cursor-pointer"><X size={16} /></button>
            </div>
            <p className="text-gray-600">
              الأسرة: <strong>{requestModalFamily.head_name}</strong> (#{requestModalFamily.case_number})
            </p>
            <form onSubmit={handleSubmitEditOrDeleteRequest} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRequestType('edit')}
                  className={`p-2 rounded-xl border cursor-pointer ${requestType === 'edit' ? 'bg-[#7a1c24] text-white' : 'bg-white'}`}
                >
                  ✏️ طلب تعديل بيانات
                </button>
                <button
                  type="button"
                  onClick={() => setRequestType('delete')}
                  className={`p-2 rounded-xl border cursor-pointer ${requestType === 'delete' ? 'bg-red-700 text-white' : 'bg-white'}`}
                >
                  🗑️ طلب حذف الملف
                </button>
              </div>
              <textarea
                required
                rows={3}
                placeholder="اكتب بالتفصيل التعديل المطلوب أو سبب الحذف ليراجعه الأب الكاهن أو الأدمن..."
                className="w-full p-2.5 border rounded-xl"
                value={requestDetails}
                onChange={e => setRequestDetails(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRequestModalFamily(null)} className="px-4 py-2 border rounded-xl cursor-pointer">إلغاء</button>
                <button type="submit" disabled={sendingRequest} className="px-5 py-2 bg-[#7a1c24] text-white rounded-xl flex items-center gap-1 cursor-pointer">
                  <Send size={13} /> {sendingRequest ? 'جاري الإرسال...' : 'إرسال الطلب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}