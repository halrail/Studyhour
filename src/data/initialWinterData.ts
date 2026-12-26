import type { Assignment, StudySlot } from '../types';
import { inferSubject } from '../config';
import { diffMinutes, extractDateKeyFromIso } from '../utils/date';

export const INITIAL_ASSIGNMENTS: Assignment[] = [
  {
    id: 'asg-math-a',
    title: '数A 青チャート',
    subject: 'math',
    targetMinutes: 360,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: '14ページ（目安 6h）',
    unitProgress: '',
    dueDate: '2026-12-27',
    memo: '冬休み課題：数A 青チャート',
    keywords: ['数A', '数a'],
  },
  {
    id: 'asg-gendai',
    title: '現代の国語ワーク',
    subject: 'japanese_bio',
    targetMinutes: 90,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: 'ワーク全範囲（目安 1.5h）',
    unitProgress: '',
    dueDate: '2026-12-27',
    memo: '冬休み課題：現代の国語ワーク',
    keywords: ['現代の国語', '現国'],
  },
  {
    id: 'asg-monogatari',
    title: '物語文ワーク',
    subject: 'japanese_bio',
    targetMinutes: 90,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: 'ワーク全範囲（目安 1.5h）',
    unitProgress: '',
    dueDate: '2026-12-27',
    memo: '冬休み課題：物語文ワーク',
    keywords: ['物語文'],
  },
  {
    id: 'asg-eicom',
    title: '英コミュワーク',
    subject: 'english',
    targetMinutes: 240,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: 'ワーク全範囲（目安 4h）',
    unitProgress: '',
    dueDate: '2026-12-27',
    memo: '冬休み課題：英コミュワーク',
    keywords: ['英コミュ'],
  },
  {
    id: 'asg-math-1',
    title: '数Ⅰ 青チャート',
    subject: 'math',
    targetMinutes: 240,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: '指定範囲（目安 4h）',
    unitProgress: '',
    dueDate: '2026-12-29',
    memo: '冬休み課題：数Ⅰ 青チャート',
    keywords: ['数Ⅰ', '数I', '数1'],
  },
  {
    id: 'asg-kobun',
    title: '古文ワーク',
    subject: 'japanese_bio',
    targetMinutes: 120,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: 'ワーク全範囲（目安 2h）',
    unitProgress: '',
    dueDate: '2026-12-29',
    memo: '冬休み課題：古文ワーク',
    keywords: ['古文'],
  },
  {
    id: 'asg-ronhyo',
    title: '論理・表現ワーク',
    subject: 'english',
    targetMinutes: 480,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: 'ワーク全範囲（目安 8h）',
    unitProgress: '',
    dueDate: '2026-12-30',
    memo: '冬休み課題：論理・表現ワーク',
    keywords: ['論理・表現', '論表'],
  },
  {
    id: 'asg-kanbun',
    title: '漢文ワーク',
    subject: 'japanese_bio',
    targetMinutes: 120,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: 'ワーク全範囲（目安 2h）',
    unitProgress: '',
    dueDate: '2026-12-30',
    memo: '冬休み課題：漢文ワーク',
    keywords: ['漢文'],
  },
  {
    id: 'asg-bio',
    title: '生物ポスター',
    subject: 'japanese_bio',
    targetMinutes: 60,
    manualMinutes: 0,
    progressOverride: null,
    status: 'not_started',
    unitLabel: 'ポスター制作（目安 1h）',
    unitProgress: '',
    dueDate: '2026-12-30',
    memo: '冬休み課題：生物ポスター',
    keywords: ['生物ポスター', '生物'],
  },
];

export function matchAssignmentsForText(
  summary: string,
  description: string,
  assignments: Assignment[],
): string[] {
  const combined = `${summary} ${description}`;
  const matched: string[] = [];
  for (const a of assignments) {
    if (a.keywords.some((kw) => kw && combined.includes(kw))) {
      matched.push(a.id);
    }
  }
  return matched;
}

interface RawSeedSlot {
  id: string;
  start: string;
  end: string;
  colorId: string;
  summary: string;
  description: string;
}

const RAW_SEED_SLOTS: RawSeedSlot[] = [
  { id: 'f6p3gkrd3kbea8thh992rc2v70', start: '2026-12-26T08:30:00+09:00', end: '2026-12-26T10:30:00+09:00', colorId: '9', summary: '数A 青チャート（2h）', description: '冬休み課題：数A 青チャート（14ページ目安6hのうち2h）' },
  { id: 'dm503mj8cn6i7pp3n8bgqrjivg', start: '2026-12-26T11:00:00+09:00', end: '2026-12-26T12:00:00+09:00', colorId: '6', summary: '現代の国語ワーク（1h）', description: '冬休み課題：現代の国語ワーク（目安1.5hのうち1h）' },
  { id: '333ccq93dquob7no7n04oe2qd0', start: '2026-12-26T13:00:00+09:00', end: '2026-12-26T15:00:00+09:00', colorId: '10', summary: '英コミュワーク（2h）', description: '冬休み課題：英コミュワーク（目安4hのうち2h）' },
  { id: 'c06b81q3op9ni2asv6bmt84hj0', start: '2026-12-26T15:30:00+09:00', end: '2026-12-26T17:00:00+09:00', colorId: '9', summary: '数A 青チャート（1.5h）', description: '冬休み課題：数A 青チャート（累計3.5h/6h）' },

  { id: 'sn57bk3ki8l1dcjgj4s8ngu5q0', start: '2026-12-27T08:30:00+09:00', end: '2026-12-27T10:30:00+09:00', colorId: '9', summary: '数A 青チャート（2h）', description: '冬休み課題：数A 青チャート（累計5.5h/6h）' },
  { id: 'seed-2026-12-27-2', start: '2026-12-27T11:00:00+09:00', end: '2026-12-27T12:00:00+09:00', colorId: '6', summary: '現国（完了）・物語文ワーク（1h）', description: '冬休み課題：現代の国語ワーク 0.5h（完了）・物語文ワーク 0.5h' },
  { id: 'seed-2026-12-27-3', start: '2026-12-27T13:00:00+09:00', end: '2026-12-27T15:00:00+09:00', colorId: '10', summary: '英コミュワーク（2h・完了）', description: '冬休み課題：英コミュワーク 2h（計4h・完了）' },
  { id: 'seed-2026-12-27-4', start: '2026-12-27T15:30:00+09:00', end: '2026-12-27T17:00:00+09:00', colorId: '9', summary: '数A・物語文ワーク（計1.5h・完了）', description: '冬休み課題：数A 青チャート 0.5h（計6h・完了）・物語文ワーク 1h（計1.5h・完了）' },

  { id: 'seed-2026-12-28-1', start: '2026-12-28T08:30:00+09:00', end: '2026-12-28T10:30:00+09:00', colorId: '9', summary: '数Ⅰ 青チャート（2h）', description: '冬休み課題：数Ⅰ 青チャート（目安4hのうち2h）' },
  { id: 'seed-2026-12-28-2', start: '2026-12-28T11:00:00+09:00', end: '2026-12-28T12:00:00+09:00', colorId: '6', summary: '古文ワーク（1h）', description: '冬休み課題：古文ワーク（目安2hのうち1h）' },
  { id: 'seed-2026-12-28-3', start: '2026-12-28T13:00:00+09:00', end: '2026-12-28T15:00:00+09:00', colorId: '10', summary: '論理・表現ワーク（2h）', description: '冬休み課題：論理・表現ワーク（目安8hのうち2h）' },
  { id: 'seed-2026-12-28-4', start: '2026-12-28T15:30:00+09:00', end: '2026-12-28T17:00:00+09:00', colorId: '10', summary: '論理・表現ワーク（1.5h）', description: '冬休み課題：論理・表現ワーク（累計3.5h/8h）' },

  { id: 'seed-2026-12-29-1', start: '2026-12-29T08:30:00+09:00', end: '2026-12-29T10:30:00+09:00', colorId: '9', summary: '数Ⅰ 青チャート（2h・完了）', description: '冬休み課題：数Ⅰ 青チャート 2h（計4h・完了）' },
  { id: 'seed-2026-12-29-2', start: '2026-12-29T11:00:00+09:00', end: '2026-12-29T12:00:00+09:00', colorId: '6', summary: '古文ワーク（1h・完了）', description: '冬休み課題：古文ワーク 1h（計2h・完了）' },
  { id: 'seed-2026-12-29-3', start: '2026-12-29T13:00:00+09:00', end: '2026-12-29T15:00:00+09:00', colorId: '10', summary: '論理・表現ワーク（2h）', description: '冬休み課題：論理・表現ワーク（累計5.5h/8h）' },
  { id: 'seed-2026-12-29-4', start: '2026-12-29T15:30:00+09:00', end: '2026-12-29T17:00:00+09:00', colorId: '6', summary: '漢文ワーク（1.5h）', description: '冬休み課題：漢文ワーク（目安2hのうち1.5h）' },

  { id: 'seed-2026-12-30-1', start: '2026-12-30T08:30:00+09:00', end: '2026-12-30T10:30:00+09:00', colorId: '10', summary: '論理・表現ワーク（2h）', description: '冬休み課題：論理・表現ワーク（累計7.5h/8h）' },
  { id: 'seed-2026-12-30-2', start: '2026-12-30T11:00:00+09:00', end: '2026-12-30T12:00:00+09:00', colorId: '6', summary: '生物ポスター（1h・完了）', description: '冬休み課題：生物ポスター（計1h・完了）' },
  { id: 'seed-2026-12-30-3', start: '2026-12-30T13:00:00+09:00', end: '2026-12-30T15:00:00+09:00', colorId: '10', summary: '論表・漢文（全完了）・英検/単語（計2h）', description: '論表 0.5h（計8h・完了）・漢文 0.5h（計2h・完了）→全課題完了！残り1hは英単語・英検2級対策' },
  { id: 'seed-2026-12-30-4', start: '2026-12-30T15:30:00+09:00', end: '2026-12-30T17:00:00+09:00', colorId: '9', summary: '青チャート解き直し（1.5h）', description: '強化枠：青チャート（数A・数Ⅰ）解き直し' },

  { id: 'seed-2027-01-04-1', start: '2027-01-04T08:30:00+09:00', end: '2027-01-04T10:30:00+09:00', colorId: '9', summary: '青チャート苦手復習（2h）', description: '強化日：青チャート（数A・数Ⅰ）苦手分野の解き直し' },
  { id: 'seed-2027-01-04-2', start: '2027-01-04T11:00:00+09:00', end: '2027-01-04T12:00:00+09:00', colorId: '6', summary: '古文・漢文 暗記復習（1h）', description: '強化日：古文・漢文の暗記と復習' },
  { id: 'seed-2027-01-04-3', start: '2027-01-04T13:00:00+09:00', end: '2027-01-04T15:00:00+09:00', colorId: '10', summary: '英検2級・英単語（2h）', description: '強化日：英検2級対策・英単語テスト準備' },
  { id: 'seed-2027-01-04-4', start: '2027-01-04T15:30:00+09:00', end: '2027-01-04T17:00:00+09:00', colorId: '10', summary: '基礎文法・解き直し（1.5h）', description: '強化日：英語基礎文法・ワークの解き直し' },

  { id: 'seed-2027-01-05-1', start: '2027-01-05T08:30:00+09:00', end: '2027-01-05T10:30:00+09:00', colorId: '9', summary: '青チャート苦手復習（2h）', description: '強化日：青チャート（数A・数Ⅰ）苦手分野の解き直し' },
  { id: 'seed-2027-01-05-2', start: '2027-01-05T11:00:00+09:00', end: '2027-01-05T12:00:00+09:00', colorId: '6', summary: '国語・生物見直し（1h）', description: '強化日：国語ワーク・生物ポスターの見直し' },
  { id: 'seed-2027-01-05-3', start: '2027-01-05T13:00:00+09:00', end: '2027-01-05T15:00:00+09:00', colorId: '10', summary: '英検2級・英単語（2h）', description: '強化日：英検2級対策・英単語テスト準備' },
  { id: 'dt2d5mh412e9j0t5b2gj3n9nng', start: '2027-01-05T15:30:00+09:00', end: '2027-01-05T17:00:00+09:00', colorId: '9', summary: '数学演習・復習（1.5h）', description: '強化日：数学の演習・間違えた問題の復習' },

  { id: 'tbftsbelbjl7tv65c9judig0vs', start: '2027-01-06T08:30:00+09:00', end: '2027-01-06T10:30:00+09:00', colorId: '9', summary: '青チャート総仕上げ（2h）', description: '強化日：青チャートの総仕上げ・ミス確認' },
  { id: '7d6osp93hkm2pusltjcjnedphs', start: '2027-01-06T11:00:00+09:00', end: '2027-01-06T12:00:00+09:00', colorId: '6', summary: '提出物最終チェック（1h）', description: '全課題の提出物最終チェック（忘れ物・抜け確認）' },
  { id: 'aaiigojn6jgo494e74btdsr4ac', start: '2027-01-06T13:00:00+09:00', end: '2027-01-06T15:00:00+09:00', colorId: '10', summary: '英検2級・英単語（2h）', description: '強化日：英検2級対策・英単語テスト準備' },
  { id: '5cdphl9ia592djnm4vms1f8o60', start: '2027-01-06T15:30:00+09:00', end: '2027-01-06T17:00:00+09:00', colorId: '10', summary: '予備・休み前調整（1.5h）', description: '予備・やり残し回収・冬休み明け準備' },
];

export const INITIAL_SLOTS: StudySlot[] = RAW_SEED_SLOTS.map((item) => ({
  id: item.id,
  summary: item.summary,
  description: item.description,
  start: item.start,
  end: item.end,
  dateKey: extractDateKeyFromIso(item.start),
  plannedMinutes: diffMinutes(item.start, item.end),
  colorId: item.colorId,
  subject: inferSubject(item.colorId, `${item.summary} ${item.description}`),
  status: 'pending',
  actualMinutes: 0,
  note: '',
  linkedAssignmentIds: matchAssignmentsForText(
    item.summary,
    item.description,
    INITIAL_ASSIGNMENTS,
  ),
}));
