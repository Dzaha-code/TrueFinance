/**
 * Daftar bank & e-wallet Indonesia yang umum dipakai pelajar/pekerja muda.
 * "Ikon" berupa monogram berwarna (bukan logo resmi) supaya tidak melanggar merek
 * dan tetap tajam di semua ukuran.
 */
export type InstitutionKind = 'bank' | 'ewallet';

export interface Institution {
  id: string;
  name: string;
  kind: InstitutionKind;
  short: string;
  color: string;
}

export const INSTITUTIONS: Institution[] = [
  { id: 'bca', name: 'BCA', kind: 'bank', short: 'BCA', color: '#0060ae' },
  { id: 'mandiri', name: 'Mandiri', kind: 'bank', short: 'MDR', color: '#1a3668' },
  { id: 'bni', name: 'BNI', kind: 'bank', short: 'BNI', color: '#f15a22' },
  { id: 'bri', name: 'BRI', kind: 'bank', short: 'BRI', color: '#00529c' },
  { id: 'bsi', name: 'BSI', kind: 'bank', short: 'BSI', color: '#00a39d' },
  { id: 'btn', name: 'BTN', kind: 'bank', short: 'BTN', color: '#003d79' },
  { id: 'cimb', name: 'CIMB Niaga', kind: 'bank', short: 'CIMB', color: '#7b1113' },
  { id: 'permata', name: 'Permata', kind: 'bank', short: 'PRMT', color: '#00614a' },
  { id: 'danamon', name: 'Danamon', kind: 'bank', short: 'DNM', color: '#f58220' },
  { id: 'ocbc', name: 'OCBC', kind: 'bank', short: 'OCBC', color: '#b01e24' },
  { id: 'panin', name: 'Panin', kind: 'bank', short: 'PNN', color: '#00539f' },
  { id: 'mega', name: 'Bank Mega', kind: 'bank', short: 'MEGA', color: '#e4002b' },
  { id: 'bjb', name: 'BJB', kind: 'bank', short: 'BJB', color: '#0f4c81' },
  { id: 'jago', name: 'Bank Jago', kind: 'bank', short: 'JAGO', color: '#ff7a00' },
  { id: 'seabank', name: 'SeaBank', kind: 'bank', short: 'SEA', color: '#f58220' },
  { id: 'blu', name: 'Blu BCA Digital', kind: 'bank', short: 'BLU', color: '#0067f5' },
  { id: 'jenius', name: 'Jenius', kind: 'bank', short: 'JNS', color: '#00a9e0' },
  { id: 'neobank', name: 'Neo Commerce', kind: 'bank', short: 'NEO', color: '#7b2fbe' },
  { id: 'dana', name: 'DANA', kind: 'ewallet', short: 'DANA', color: '#118eea' },
  { id: 'ovo', name: 'OVO', kind: 'ewallet', short: 'OVO', color: '#4c3494' },
  { id: 'gopay', name: 'GoPay', kind: 'ewallet', short: 'GO', color: '#00aad2' },
  { id: 'shopeepay', name: 'ShopeePay', kind: 'ewallet', short: 'SPAY', color: '#ee4d2d' },
  { id: 'linkaja', name: 'LinkAja', kind: 'ewallet', short: 'LINKA', color: '#e82529' },
  { id: 'sakuku', name: 'Sakuku', kind: 'ewallet', short: 'SKU', color: '#f5a623' },
  { id: 'astrapay', name: 'AstraPay', kind: 'ewallet', short: 'ASTRA', color: '#0b5fbf' },
  { id: 'isaku', name: 'iSaku', kind: 'ewallet', short: 'ISAKU', color: '#f58220' }
];

export function institutionById(id?: string | null): Institution | undefined {
  if (!id) return undefined;
  return INSTITUTIONS.find((i) => i.id === id);
}

export const BANK_LIST = INSTITUTIONS.filter((i) => i.kind === 'bank');
export const EWALLET_LIST = INSTITUTIONS.filter((i) => i.kind === 'ewallet');
