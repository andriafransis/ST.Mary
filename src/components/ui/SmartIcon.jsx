import {
  Church, Bird, Cross, CalendarDays, HandHeart, GraduationCap, Pin, School, BookOpen, Users, Bus,
  ScrollText, ClipboardList, Flame, FolderOpen, ChartColumn, Wrench, Star, Ticket, Mail, CircleCheck,
  Shield, House, Cake, TriangleAlert, Puzzle, User, Leaf, Plus, Folders, Book, Stethoscope, NotebookPen,
  Medal, Search, Library, MessageCircle, Coins, AlarmClock, Crown, Sparkles, Link, Newspaper, PartyPopper,
  Handshake, Heart, Scale, Monitor, Lock, Zap, Gem, PhoneOff, TrendingUp, Presentation, Building2,
  Droplet, Tv, Play, Image, Clapperboard, Camera, Salad, Music, Mic, CalendarRange, Palmtree, Tent,
  MailOpen, Brain, Smartphone, Sun, Moon, Sunrise, Save, Palette, TreePine, ReceiptText, Archive, Settings,
  Shapes, Video, MapPin, Phone, FileText, Award, Baby, Bell, QrCode, Gift, Radio, Landmark
} from 'lucide-react';

// تحويل الإيموجي اللي متخزن في البيانات لأيقونة خطية موحدة.
// البيانات نفسها مش بتتغير: لو الإيموجي مش معروف بيتعرض زي ما هو.
const MAP = {
  '⛪': Church, '💒': Church, '🕊': Bird, '✝': Cross, '☦': Cross, '📅': CalendarDays, '🗓': CalendarRange,
  '📆': CalendarDays, '🙏': HandHeart, '🎓': GraduationCap, '📌': Pin, '📍': MapPin, '🏫': School,
  '📖': BookOpen, '📘': Book, '📙': Book, '📗': Book, '📕': Book, '📚': Library, '👥': Users, '👤': User,
  '👨‍👩‍👦': Users, '👨‍👩‍👧‍👦': Users, '👨‍👩‍👧': Users, '👪': Users, '👨‍🏫': Presentation, '🚌': Bus,
  '📜': ScrollText, '📋': ClipboardList, '🕯': Flame, '📂': FolderOpen, '📁': FolderOpen, '🗂': Folders,
  '📊': ChartColumn, '📈': TrendingUp, '🛠': Wrench, '🔧': Wrench, '⚙': Settings, '⭐': Star, '🌟': Star,
  '🎟': Ticket, '🎫': Ticket, '💌': Mail, '✉': Mail, '📩': MailOpen, '📨': MailOpen, '✅': CircleCheck,
  '✔': CircleCheck, '🛡': Shield, '🏠': House, '🏡': House, '🎂': Cake, '⚠': TriangleAlert, '🧩': Puzzle,
  '🌿': Leaf, '🌱': Leaf, '➕': Plus, '🩺': Stethoscope, '📝': NotebookPen, '🏅': Medal, '🏆': Award,
  '🔍': Search, '🔎': Search, '💬': MessageCircle, '💰': Coins, '💵': Coins, '⏰': AlarmClock, '👑': Crown,
  '✨': Sparkles, '🔗': Link, '📰': Newspaper, '🎉': PartyPopper, '🤝': Handshake, '❤': Heart, '♥': Heart,
  '⚖': Scale, '🖥': Monitor, '💻': Monitor, '🔐': Lock, '🔒': Lock, '⚡': Zap, '💍': Gem, '📿': Gem,
  '📵': PhoneOff, '📞': Phone, '☎': Phone, '🏢': Building2, '🏛': Landmark, '💧': Droplet, '📺': Tv,
  '▶': Play, '🖼': Image, '🎬': Clapperboard, '📸': Camera, '📷': Camera, '🎥': Video, '🥗': Salad,
  '🎵': Music, '🎶': Music, '🎤': Mic, '🏖': Palmtree, '🏕': Tent, '🧠': Brain, '📱': Smartphone,
  '☀': Sun, '🌙': Moon, '🌅': Sunrise, '💾': Save, '🎨': Palette, '🌳': TreePine, '🌲': TreePine,
  '🧾': ReceiptText, '⚰': Archive, '📄': FileText, '📃': FileText, '👶': Baby, '🔔': Bell, '🎁': Gift,
  '📡': Radio, '🔴': Radio, '🔳': QrCode, '🔷': Shapes
};

const CLEAN_RE = /[\uFE0F\u{1F3FB}-\u{1F3FF}]/gu;

export function iconComponentFor(icon) {
  if (typeof icon !== 'string') return null;
  const key = icon.replace(CLEAN_RE, '').trim();
  return MAP[key] || null;
}

export default function SmartIcon({ icon, size = 22, className = '', strokeWidth = 1.9 }) {
  const Cmp = iconComponentFor(icon);
  if (Cmp) return <Cmp size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
  if (icon && typeof icon !== 'string') return icon;
  return <span className={className} aria-hidden="true">{icon}</span>;
}
