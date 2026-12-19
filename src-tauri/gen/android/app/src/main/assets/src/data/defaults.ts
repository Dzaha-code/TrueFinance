import type { Category } from '../domain/types.ts';

type Seed = Omit<Category, 'id'>;

export const DEFAULT_CATEGORIES: Seed[] = [
  { name: 'Makan', kind: 'expense', bucket: 'need', color: '#0e6b4f', parentId: null },
  { name: 'Transport', kind: 'expense', bucket: 'need', color: '#2f6fb3', parentId: null },
  { name: 'Kos / sewa', kind: 'expense', bucket: 'need', color: '#7b5ea7', parentId: null },
  { name: 'Pulsa & data', kind: 'expense', bucket: 'need', color: '#b4762f', parentId: null },
  { name: 'Belanja harian', kind: 'expense', bucket: 'need', color: '#4f7a6a', parentId: null },
  { name: 'Nongkrong', kind: 'expense', bucket: 'want', color: '#c4632f', parentId: null },
  { name: 'Hiburan', kind: 'expense', bucket: 'want', color: '#a05a7b', parentId: null },
  { name: 'Langganan', kind: 'expense', bucket: 'want', color: '#6a6ab0', parentId: null },
  { name: 'Kesehatan', kind: 'expense', bucket: 'need', color: '#3f7f7a', parentId: null },
  { name: 'Lainnya', kind: 'expense', bucket: 'want', color: '#8a8f8c', parentId: null },
  { name: 'Uang saku', kind: 'income', bucket: 'need', color: '#0e6b4f', parentId: null },
  { name: 'Gaji', kind: 'income', bucket: 'need', color: '#1f7a4d', parentId: null },
  { name: 'Bonus', kind: 'income', bucket: 'need', color: '#2f8f5b', parentId: null },
  { name: 'Hadiah', kind: 'income', bucket: 'need', color: '#46a271', parentId: null }
];

export const ACCOUNT_PRESETS = [
  { name: 'Uang tunai', type: 'cash' as const, color: '#7d8b84' },
  { name: 'BCA', type: 'bank' as const, color: '#1f6feb' },
  { name: 'DANA', type: 'ewallet' as const, color: '#118eea' },
  { name: 'ShopeePay', type: 'ewallet' as const, color: '#ee4d2d' },
  { name: 'Tabungan', type: 'savings' as const, color: '#0e6b4f' }
];
