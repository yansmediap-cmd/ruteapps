export const ASSET_TYPES = [
  { value: 'billboard', label: 'Billboard', color: '#DC2626', icon: '■' },
  { value: 'neonbox', label: 'Neon Box', color: '#F97316', icon: '◆' },
  { value: 'umbul_umbul', label: 'Umbul-Umbul', color: '#FACC15', icon: '▲' },
  { value: 'dealer', label: 'Dealer', color: '#2563EB', icon: '★' },
  { value: 'ahass', label: 'AHASS', color: '#9333EA', icon: '⚙' },
  { value: 'pos', label: 'POS Service', color: '#06B6D4', icon: '●' },
  { value: 'restaurant', label: 'Restaurant', color: '#EC4899', icon: '☕' },
  { value: 'hotel', label: 'Hotel', color: '#6366F1', icon: '⌂' },
  { value: 'tourism', label: 'Tourism', color: '#10B981', icon: '⛱' },
  { value: 'spbu', label: 'SPBU', color: '#EAB308', icon: '⛽' },
  { value: 'event', label: 'Event', color: '#14B8A6', icon: '⚑' },
  { value: 'competitor', label: 'Competitor', color: '#6B7280', icon: '○' },
  { value: 'traffic_point', label: 'Traffic Point', color: '#84CC16', icon: '⚠' },
  { value: 'accident_point', label: 'Accident Point', color: '#E11D48', icon: '✖' },
]

export const STATUSES = [
  { value: 'active', label: 'Active', color: '#10B981' },
  { value: 'maintenance', label: 'Maintenance', color: '#F59E0B' },
  { value: 'damaged', label: 'Damaged', color: '#EF4444' },
  { value: 'expired', label: 'Expired', color: '#6B7280' },
]

export const AREAS = [
  'Tanjung Pandan',
  'Manggar',
  'Sijuk',
  'Tanjung Tinggi',
  'Tanjung Kelayang',
  'Membalong',
  'Kelapa Kampit',
  'Gantung',
  'Belitung Timur',
  'Belitung Barat',
]

export const BELITUNG_CENTER = { lat: -2.8500, lng: 107.9500, zoom: 10 }

export const getTypeMeta = (type) => ASSET_TYPES.find(t => t.value === type) || ASSET_TYPES[0]
export const getStatusMeta = (status) => STATUSES.find(s => s.value === status) || STATUSES[0]
