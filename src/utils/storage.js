// Demo database helpers using browser localStorage
export const load = (key, fallback = []) => {
  const parsed = JSON.parse(localStorage.getItem(key)) ?? fallback;
  // Automatically purge legacy unstructured blood records missing bloodSos.bloodGroup
  if (key === 'entries' && Array.isArray(parsed)) {
    const cleaned = parsed.filter((e) => !isLegacyUnformattedBloodEntry(e));
    if (cleaned.length !== parsed.length) {
      try {
        localStorage.setItem('entries', JSON.stringify(cleaned));
      } catch {
        // ignore quota errors during cleanup
      }
    }
    return cleaned;
  }
  return parsed;
};
export const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    if (err?.name === 'QuotaExceededError' || err?.code === 22 || err?.code === 1014) {
      throw new Error('Browser storage is full. Please upload a smaller image (under 200KB).');
    }
    throw err;
  }
};

export const cleanCnic = (cnic = '') => String(cnic).replace(/\D/g, '');

// Format digits into standard Pakistani CNIC pattern: XXXXX-XXXXXXX-X
export function formatCnic(value = '') {
  const digits = cleanCnic(value).slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

// Reject wrong lengths or repeated-digit dummy CNICs like 0000000000000
export function isValidCnic(value = '') {
  const digits = cleanCnic(value);
  return digits.length === 13 && !/^(\d)\1{12}$/.test(digits);
}

// Format Pakistani mobile number: 03XX-XXXXXXX
export function formatPhone(value = '') {
  const digits = String(value).replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export function isValidPkPhone(value = '') {
  const digits = String(value).replace(/\D/g, '');
  return /^03\d{9}$/.test(digits);
}

export const PHYSICAL_CATEGORIES = new Set(['food', 'clothes']);
export const isPhysicalCategory = (categoryId) => PHYSICAL_CATEGORIES.has(categoryId);

export const DIGITAL_CATEGORIES = new Set(['zakat', 'medical']);
export const isDigitalCategory = (categoryId) => DIGITAL_CATEGORIES.has(categoryId);

export const RATION_KITS = [
  {
    id: 'standard_family',
    label: 'Standard Family Monthly Ration Kit (4–5 Members)',
    contents: '10kg Flour (Atta), 5kg Rice, 3L Cooking Oil, 3kg Pulses (Daal), 2kg Sugar, Tea & Basic Spices',
  },
  {
    id: 'large_family',
    label: 'Large Family Monthly Ration Kit (6+ Members)',
    contents: '20kg Flour (Atta), 8kg Rice, 5L Cooking Oil, 5kg Pulses (Daal), 3kg Sugar, Tea & Spices',
  },
  {
    id: 'infant_pack',
    label: 'Infant & Child Nutrition Pack',
    contents: 'Infant Formula / Dry Milk Powder, Baby Cereal/Porridge & Child Nutrition Essentials',
  },
];

export const VOLUNTEER_TRANSPORT_MODES = [
  { id: 'foot_bicycle', label: 'On Foot / Bicycle (5 kg max)', maxWeightKg: 5 },
  { id: 'motorbike', label: 'Motorbike (15 kg max)', maxWeightKg: 15 },
  { id: 'car_van', label: 'Car / Rickshaw / Van (50 kg max)', maxWeightKg: 50 },
];

export const CLOTHES_KITS = [
  {
    id: 'adult_seasonal',
    label: 'Seasonal Adult Clothing Pack (Men / Women)',
    contents: 'Complete Shalwar Kameez / Winter Shawl or Jacket Pack (Sizes S–XL)',
    defaultWeightKg: 2,
  },
  {
    id: 'kids_bundle',
    label: 'Kids & School Wear Bundle',
    contents: 'Age-Matched Seasonal Clothes & School Sweater/Uniform Pack (Ages 2–15)',
    defaultWeightKg: 1.5,
  },
  {
    id: 'infant_wear',
    label: 'Newborn & Infant Essential Kit',
    contents: 'Soft Infant Suits, Wrapping Sheets & Warm Baby Essentials',
    defaultWeightKg: 1,
  },
  {
    id: 'winter_bedding',
    label: 'Winter Blankets & Bedding Pack',
    contents: 'Heavy Quilt / Warm Blanket & Bed Sheet Dignity Pack',
    defaultWeightKg: 3.5,
  },
];

export const MEDICAL_CARE_TYPES = [
  {
    id: 'prescription_medicines',
    label: 'Prescription Medicines & Monthly Packs',
    contents: 'Diabetes Insulin, Cardiac, Blood Pressure & Chronic Care Medicines',
    defaultWeightKg: 1.5,
  },
  {
    id: 'surgery_hospital',
    label: 'Surgery & Hospital Bills',
    contents: 'Urgent Hospitalization, Operations & Emergency Ward Expenses',
    defaultWeightKg: 0,
  },
  {
    id: 'lab_diagnostics',
    label: 'Lab Tests & Medical Diagnostics',
    contents: 'MRI, CT Scan, Blood Work & Diagnostic Reports',
    defaultWeightKg: 0,
  },
  {
    id: 'medical_equipment',
    label: 'Medical Devices & Mobility Aid',
    contents: 'Wheelchairs, Nebulizers, Glucometers & Oxygen Supplies',
    defaultWeightKg: 8,
  },
];

// Determine clean display label for category / fund type per contribution
export function getDonationFundLabel(entry, viewerCnic = '') {
  if (!entry) return '';
  if (entry.category === 'zakat') {
    const proofs = entry.paymentProofs || [];
    if (viewerCnic && proofs.length > 0) {
      const ownProofs = proofs.filter((p) => p.donorCnic === viewerCnic);
      const latestOwn = ownProofs[ownProofs.length - 1];
      if (latestOwn?.fundType === 'Zakat' || latestOwn?.fundType === 'General Financial Aid') {
        return latestOwn.fundType;
      }
    }
    if (entry.paymentProof?.fundType === 'Zakat' || entry.paymentProof?.fundType === 'General Financial Aid') {
      return entry.paymentProof.fundType;
    }
    if (entry.fundType === 'Zakat' || entry.fundType === 'General Financial Aid') {
      return entry.fundType;
    }
    const isNonZakatCause =
      (entry.causeType && entry.causeType !== 'individual') ||
      Boolean(entry.isSyed) ||
      entry.donationMode === 'general';
    return isNonZakatCause ? 'General Financial Aid' : 'Zakat';
  }
  const map = {
    blood: 'Blood',
    food: 'Food & Ration',
    clothes: 'Clothes & Essentials',
    medical: 'Medical Aid',
  };
  return map[entry.category] || entry.category;
}

// Filter out legacy unformatted blood entries that lack structured bloodSos.bloodGroup
export function isLegacyUnformattedBloodEntry(entry) {
  return entry?.category === 'blood' && !entry?.bloodSos?.bloodGroup;
}

// Strict schema check for Dashboard tracking lists & badge counts
export function isValidTrackedEntry(entry) {
  if (!entry || !entry.category) return false;
  if (isLegacyUnformattedBloodEntry(entry)) return false;
  if (isLegacyTestCashEntry(entry)) return false;
  return true;
}

// Filter out legacy test donor cash-offer entries with no recipient/proof
export function isLegacyTestCashEntry(entry) {
  return (
    entry?.category === 'zakat' &&
    entry?.type === 'donor' &&
    entry?.status === 'open' &&
    !entry?.matchedBy &&
    !entry?.paymentProof &&
    !(entry?.paymentProofs?.length > 0)
  );
}

export function getFundingStats(entry) {
  const goalAmount = Number(entry?.goalAmount ?? entry?.quantity ?? 0);
  const confirmedAmount = Number(entry?.confirmedAmount ?? 0);
  const pendingAmount = Number(entry?.pendingAmount ?? 0);
  // Remaining Needed subtracts both Confirmed and Pending reservations
  const availableRemaining = Math.max(0, goalAmount - (confirmedAmount + pendingAmount));
  const isFulfilled =
    entry?.status === 'FULFILLED' ||
    entry?.status === 'COMPLETED' ||
    (goalAmount > 0 && confirmedAmount >= goalAmount && pendingAmount === 0);
  const confirmedPct = goalAmount > 0 ? Math.min(100, Math.round((confirmedAmount / goalAmount) * 100)) : 0;
  const pendingPct = goalAmount > 0 ? Math.min(100 - confirmedPct, Math.round((pendingAmount / goalAmount) * 100)) : 0;

  return {
    goalAmount,
    confirmedAmount,
    pendingAmount,
    availableRemaining,
    isFulfilled,
    confirmedPct,
    pendingPct,
  };
}

export const PAYMENT_METHOD_LABELS = {
  jazzcash: 'JazzCash',
  easypaisa: 'EasyPaisa',
  bank: 'Bank IBAN',
};

export function isValidPaymentAccount(paymentMethod, accountNumber = '') {
  const raw = String(accountNumber).trim();
  if (paymentMethod === 'jazzcash' || paymentMethod === 'easypaisa') {
    return isValidPkPhone(raw);
  }
  if (paymentMethod === 'bank') {
    const iban = raw.replace(/\s+/g, '').toUpperCase();
    return /^PK\d{2}[A-Z0-9]{20}$/.test(iban);
  }
  return false;
}

const ALLOWED_PROOF_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png']);
const MAX_PROOF_BYTES = 1.5 * 1024 * 1024; // 1.5 MB limit for localStorage demo safety

export function readProofFile(file, imagesOnly = false) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected.'));
      return;
    }
    const allowedSet = imagesOnly ? ALLOWED_IMAGE_TYPES : ALLOWED_PROOF_TYPES;
    const extRegex = imagesOnly ? /\.(jpe?g|png)$/i : /\.(jpe?g|png|pdf)$/i;
    if (!allowedSet.has(file.type) && !extRegex.test(file.name)) {
      reject(
        new Error(
          imagesOnly
            ? `Unsupported file "${file.name}". Upload .jpg or .png photo only.`
            : `Unsupported file "${file.name}". Upload .jpg, .png, or .pdf only.`
        )
      );
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      reject(new Error(`File "${file.name}" exceeds 1.5 MB limit for browser storage.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl: reader.result,
        uploadedAt: new Date().toISOString(),
      });
    reader.onerror = () => reject(new Error(`Could not read file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export async function fetchCategories() {
  const res = await fetch('/categories.json');
  if (!res.ok) throw new Error('Could not load categories.');
  return res.json();
}

export async function hashText(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Seeds 4 realistic verified Financial & Zakat demo cards (and their recipient profiles)
 * once into localStorage so Donors can immediately test Zakat vs General Fund filtering.
 */
export function seedFinancialDemoData() {
  // One-time migration: ensure any existing Mode 1 Zakat proof on Ayesha Bibi's card is tagged 'Zakat'
  if (!localStorage.getItem('migrate_ayesha_zakat_v1')) {
    const currentEntries = load('entries');
    const migrated = currentEntries.map((e) => {
      if (e.key !== 1700000001002 && e.name !== 'Ayesha Bibi') return e;
      return {
        ...e,
        fundType: 'Zakat',
        paymentProof: e.paymentProof ? { ...e.paymentProof, fundType: e.paymentProof.fundType || 'Zakat' } : e.paymentProof,
        paymentProofs: (e.paymentProofs || []).map((p) => ({
          ...p,
          fundType: p.fundType || 'Zakat',
        })),
      };
    });
    save('entries', migrated);
    localStorage.setItem('migrate_ayesha_zakat_v1', '1');
  }

  const extraFinancialEntries = [
    {
      key: 1700000001005,
      category: 'zakat',
      type: 'receiver',
      causeType: 'individual',
      fundType: 'Zakat',
      isSyed: false,
      by: '3310011223344',
      name: 'Ruqayya Bibi',
      city: 'Faisalabad',
      title: 'Widow medical & household support',
      quantity: 18000,
      goalAmount: 18000,
      confirmedAmount: 0,
      pendingAmount: 0,
      details: 'Widow medical & household support',
      shariahDeclared: true,
      status: 'open',
    },
    {
      key: 1700000001006,
      category: 'zakat',
      type: 'receiver',
      causeType: 'individual',
      fundType: 'Zakat',
      isSyed: false,
      by: '1730144556677',
      name: 'Hamza Khan',
      city: 'Peshawar',
      title: 'Orphan school & winter support',
      quantity: 25000,
      goalAmount: 25000,
      confirmedAmount: 0,
      pendingAmount: 0,
      details: 'Orphan school & winter support',
      shariahDeclared: true,
      status: 'open',
    },
    {
      key: 1700000001007,
      category: 'zakat',
      type: 'receiver',
      causeType: 'committee',
      fundType: 'General Financial Aid',
      isSyed: false,
      by: '3630255667788',
      name: 'Tariq Javed',
      city: 'Multan',
      title: 'Small shop flood/rain repair',
      quantity: 35000,
      goalAmount: 35000,
      confirmedAmount: 0,
      pendingAmount: 0,
      details: 'Small shop flood/rain repair',
      shariahDeclared: false,
      status: 'open',
    },
  ];

  if (localStorage.getItem('seed_financial_v1')) {
    if (!localStorage.getItem('seed_financial_v2')) {
      const existingEntries = load('entries');
      const existingKeys = new Set(existingEntries.map((e) => e.key));
      save('entries', [
        ...existingEntries,
        ...extraFinancialEntries.filter((e) => !existingKeys.has(e.key)),
      ]);
      localStorage.setItem('seed_financial_v2', '1');
    }
    return;
  }

  const demoUsers = [
    {
      name: 'Muhammad Usman',
      email: 'usman.demo@amaanat.pk',
      cnic: '3520211122233',
      phone: '0301-4455667',
      city: 'Lahore',
      role: 'receiver',
      isSyed: false,
      paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0301-4455667' },
      family: { fatherCnic: '3520200000011', motherCnic: '3520200000012', spouseCnic: '', childrenCnics: [] },
      accountStatus: 'VERIFIED',
      zakatEligibility: { nisab: 159214, netWealth: 15000, eligible: true, zakatDue: 0 },
      shariahDeclared: true,
      reviewFlag: { flagged: false, reason: '' },
    },
    {
      name: 'Ayesha Bibi',
      email: 'ayesha.demo@amaanat.pk',
      cnic: '3630244455566',
      phone: '0345-7788990',
      city: 'Multan',
      role: 'receiver',
      isSyed: false,
      paymentDetails: { paymentMethod: 'easypaisa', accountNumber: '0345-7788990' },
      family: { fatherCnic: '3630200000021', motherCnic: '3630200000022', spouseCnic: '', childrenCnics: [] },
      accountStatus: 'VERIFIED',
      zakatEligibility: { nisab: 159214, netWealth: 8000, eligible: true, zakatDue: 0 },
      shariahDeclared: true,
      reviewFlag: { flagged: false, reason: '' },
    },
    {
      name: 'Jamia Masjid Noor Committee',
      email: 'masjidnoor.demo@amaanat.pk',
      cnic: '3520177788899',
      phone: '0321-5544332',
      city: 'Lahore',
      role: 'receiver',
      isSyed: false,
      paymentDetails: { paymentMethod: 'bank', accountNumber: 'PK36SCBL0000001123456702' },
      family: { fatherCnic: '3520100000031', motherCnic: '3520100000032', spouseCnic: '', childrenCnics: [] },
      accountStatus: 'VERIFIED',
      zakatEligibility: null,
      shariahDeclared: false,
      reviewFlag: { flagged: false, reason: '' },
    },
    {
      name: 'Syed Hassan Ali',
      email: 'syedhassan.demo@amaanat.pk',
      cnic: '3740599988877',
      phone: '0312-9988776',
      city: 'Rawalpindi',
      role: 'receiver',
      isSyed: true,
      paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0312-9988776' },
      family: { fatherCnic: '3740500000041', motherCnic: '3740500000042', spouseCnic: '', childrenCnics: [] },
      accountStatus: 'VERIFIED',
      zakatEligibility: null,
      shariahDeclared: false,
      reviewFlag: { flagged: false, reason: '' },
    },
  ];

  const demoEntries = [
    {
      key: 1700000001001,
      category: 'zakat',
      type: 'receiver',
      causeType: 'individual',
      isSyed: false,
      by: '3520211122233',
      name: 'Muhammad Usman',
      city: 'Lahore',
      title: 'Kidney Dialysis Support',
      quantity: 25000,
      goalAmount: 25000,
      confirmedAmount: 0,
      pendingAmount: 0,
      details: 'Kidney Dialysis Support',
      shariahDeclared: true,
      status: 'open',
    },
    {
      key: 1700000001002,
      category: 'zakat',
      type: 'receiver',
      causeType: 'individual',
      isSyed: false,
      by: '3630244455566',
      name: 'Ayesha Bibi',
      city: 'Multan',
      title: 'Widow Monthly Ration',
      quantity: 12000,
      goalAmount: 12000,
      confirmedAmount: 0,
      pendingAmount: 0,
      details: 'Widow Monthly Ration',
      shariahDeclared: true,
      status: 'open',
    },
    {
      key: 1700000001003,
      category: 'zakat',
      type: 'receiver',
      causeType: 'mosque',
      isSyed: false,
      by: '3520177788899',
      name: 'Jamia Masjid Noor Committee',
      city: 'Lahore',
      title: 'Solar & Roof Repair',
      quantity: 80000,
      goalAmount: 80000,
      confirmedAmount: 0,
      pendingAmount: 0,
      details: 'Solar & Roof Repair',
      shariahDeclared: false,
      status: 'open',
    },
    {
      key: 1700000001004,
      category: 'zakat',
      type: 'receiver',
      causeType: 'individual',
      isSyed: true,
      by: '3740599988877',
      name: 'Syed Hassan Ali',
      city: 'Rawalpindi',
      title: 'Children School Fees',
      quantity: 18000,
      goalAmount: 18000,
      confirmedAmount: 0,
      pendingAmount: 0,
      details: 'Children School Fees',
      shariahDeclared: false,
      status: 'open',
    },
  ];

  const existingUsers = load('users');
  const existingCnics = new Set(existingUsers.map((u) => u.cnic));
  const mergedUsers = [...existingUsers, ...demoUsers.filter((u) => !existingCnics.has(u.cnic))];
  save('users', mergedUsers);

  const existingEntries = load('entries');
  const existingKeys = new Set(existingEntries.map((e) => e.key));
  const mergedEntries = [
    ...existingEntries,
    ...[...demoEntries, ...extraFinancialEntries].filter((e) => !existingKeys.has(e.key)),
  ];
  save('entries', mergedEntries);

  localStorage.setItem('seed_financial_v1', '1');
  localStorage.setItem('seed_financial_v2', '1');
}

function makeSvgSlipDataUrl(title, subtitle, line1, line2, accent = '#0F5132') {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="260" viewBox="0 0 520 260">
    <rect width="520" height="260" rx="12" fill="#f8faf9" stroke="${accent}" stroke-width="3"/>
    <rect width="520" height="48" rx="10" fill="${accent}"/>
    <text x="20" y="31" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#ffffff">${esc(title)}</text>
    <text x="20" y="82" font-family="Arial, sans-serif" font-size="15" font-weight="bold" fill="#1c2b22">${esc(subtitle)}</text>
    <text x="20" y="118" font-family="Arial, sans-serif" font-size="14" fill="#374151">${esc(line1)}</text>
    <text x="20" y="150" font-family="Arial, sans-serif" font-size="14" fill="#374151">${esc(line2)}</text>
    <rect x="20" y="185" width="180" height="42" rx="8" fill="#dcfce7" stroke="#16a34a"/>
    <text x="34" y="211" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#15803d">VERIFIED &amp; STAMPED</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Seeds 2 realistic verified Urgent Patient Blood Requests if none exist yet.
 */
export function seedBloodDemoData() {
  const extraBloodRequests = [
    {
      key: 1700000002003,
      category: 'blood',
      type: 'receiver',
      by: '3630255667788',
      name: 'Tariq Javed',
      city: 'Multan',
      title: 'Urgent B+ Needed (3 bags)',
      quantity: 3,
      details: 'B+ • Nishtar Hospital Blood Bank, Multan • Emergency transfusion',
      bloodSos: {
        role: 'receiver',
        bloodGroup: 'B+',
        bags: 3,
        remainingBags: 3,
        bloodBankNameAddress: 'Nishtar Hospital Blood Bank, Multan',
        bloodBankContact: '061-9200231',
        stockConfirmed: true,
        doctorContact: 'Dr. Tariq (0300-6112233)',
        attendantContact: '0301-5566778',
        urgencyNote: '3 bags of B+ required urgently; Nishtar Blood Bank confirmed stock.',
        prescriptionSlip: {
          fileName: 'rx-tariq-bplus.svg',
          dataUrl: makeSvgSlipDataUrl(
            'DOCTOR PRESCRIPTION SLIP',
            'Patient: Tariq Javed (Multan)',
            'Required: 3 Bags B+ Packed Red Cells',
            'Prescribed by: Dr. Tariq (0300-6112233)',
            '#b91c1c'
          ),
        },
        requisitionReceipt: {
          fileName: 'nishtar-bplus-stock.svg',
          dataUrl: makeSvgSlipDataUrl(
            'BLOOD BANK STOCK CONFIRMATION',
            'Nishtar Hospital Blood Bank, Multan',
            'Direct Phone: 061-9200231 | Blood Group: B+',
            'Stock Confirmed: 3 Bags Available / Reservable',
            '#0F5132'
          ),
        },
      },
      status: 'open',
    },
    {
      key: 1700000002004,
      category: 'blood',
      type: 'receiver',
      by: '3740566778899',
      name: 'Nadia Saleem',
      city: 'Rawalpindi',
      title: 'Urgent O- Needed (2 bags)',
      quantity: 2,
      details: 'O- • Holy Family Blood Bank, Rawalpindi • Urgent surgical need',
      bloodSos: {
        role: 'receiver',
        bloodGroup: 'O-',
        bags: 2,
        remainingBags: 2,
        bloodBankNameAddress: 'Holy Family Blood Bank, Rawalpindi',
        bloodBankContact: '051-9290321',
        stockConfirmed: true,
        doctorContact: 'Dr. Sana (0321-7788990)',
        attendantContact: '0321-6677889',
        urgencyNote: 'Rare O- group needed for scheduled surgery at Holy Family Hospital.',
        prescriptionSlip: {
          fileName: 'rx-nadia-oneg.svg',
          dataUrl: makeSvgSlipDataUrl(
            'DOCTOR PRESCRIPTION SLIP',
            'Patient: Nadia Saleem (Rawalpindi)',
            'Required: 2 Bags O- Whole Blood',
            'Prescribed by: Dr. Sana (0321-7788990)',
            '#b91c1c'
          ),
        },
        requisitionReceipt: {
          fileName: 'holyfamily-oneg-stock.svg',
          dataUrl: makeSvgSlipDataUrl(
            'BLOOD BANK STOCK CONFIRMATION',
            'Holy Family Blood Bank, Rawalpindi',
            'Direct Phone: 051-9290321 | Blood Group: O-',
            'Stock Confirmed: 2 Bags Available / Reservable',
            '#0F5132'
          ),
        },
      },
      status: 'open',
    },
    {
      key: 1700000002005,
      category: 'blood',
      type: 'receiver',
      by: '3310011223344',
      name: 'Ruqayya Bibi',
      city: 'Faisalabad',
      title: 'Urgent AB+ Needed (2 bags)',
      quantity: 2,
      details: 'AB+ • Allied Hospital Blood Bank, Faisalabad • ICU transfusion',
      bloodSos: {
        role: 'receiver',
        bloodGroup: 'AB+',
        bags: 2,
        remainingBags: 2,
        bloodBankNameAddress: 'Allied Hospital Blood Bank, Faisalabad',
        bloodBankContact: '041-9210080',
        stockConfirmed: true,
        doctorContact: 'Dr. Bilal (0301-4455112)',
        attendantContact: '0300-4112233',
        urgencyNote: 'ICU patient requires 2 bags AB+ today; Blood Bank confirmed stock.',
        prescriptionSlip: {
          fileName: 'rx-ruqayya-abplus.svg',
          dataUrl: makeSvgSlipDataUrl(
            'DOCTOR PRESCRIPTION SLIP',
            'Patient: Ruqayya Bibi (Faisalabad)',
            'Required: 2 Bags AB+ Packed Cells',
            'Prescribed by: Dr. Bilal (0301-4455112)',
            '#b91c1c'
          ),
        },
        requisitionReceipt: {
          fileName: 'allied-abplus-stock.svg',
          dataUrl: makeSvgSlipDataUrl(
            'BLOOD BANK STOCK CONFIRMATION',
            'Allied Hospital Blood Bank, Faisalabad',
            'Direct Phone: 041-9210080 | Blood Group: AB+',
            'Stock Confirmed: 2 Bags Available / Reservable',
            '#0F5132'
          ),
        },
      },
      status: 'open',
    },
  ];

  if (localStorage.getItem('seed_blood_v1')) {
    if (!localStorage.getItem('seed_blood_v2')) {
      const existingEntries = load('entries');
      const existingKeys = new Set(existingEntries.map((e) => e.key));
      save('entries', [
        ...existingEntries,
        ...extraBloodRequests.filter((e) => !existingKeys.has(e.key)),
      ]);
      localStorage.setItem('seed_blood_v2', '1');
    }
    return;
  }

  const existingEntries = load('entries');
  const hasPatientBloodRequests = existingEntries.some(
    (e) => e.category === 'blood' && e.type === 'receiver' && e.bloodSos?.bloodGroup
  );

  if (!hasPatientBloodRequests) {
    const demoBloodRequests = [
      {
        key: 1700000002001,
        category: 'blood',
        type: 'receiver',
        by: '3520288811122',
        name: 'Zainab Tariq (Attendant: Tariq Mehmood)',
        city: 'Lahore',
        title: 'Urgent O+ Needed (2 bags)',
        quantity: 2,
        details: 'O+ • Jinnah Hospital Blood Bank, Canal Road, Lahore • Thalassemia transfusion',
        bloodSos: {
          role: 'receiver',
          bloodGroup: 'O+',
          bags: 2,
          remainingBags: 2,
          bloodBankNameAddress: 'Jinnah Hospital Blood Bank, Canal Road, Lahore',
          bloodBankContact: '042-99231400',
          stockConfirmed: true,
          doctorContact: 'Dr. Kamran (0321-4455990)',
          attendantContact: '0300-8451290',
          urgencyNote: 'Thalassemia transfusion required urgently today; Blood Bank confirmed 2 O+ bags in stock.',
          prescriptionSlip: {
            fileName: 'rx-zainab-tariq.svg',
            dataUrl: makeSvgSlipDataUrl(
              'DOCTOR PRESCRIPTION SLIP',
              'Patient: Zainab Tariq (Thalassemia)',
              'Required: 2 Bags O+ Packed Red Cells',
              'Prescribed by: Dr. Kamran (0321-4455990)',
              '#b91c1c'
            ),
          },
          requisitionReceipt: {
            fileName: 'jinnah-bloodbank-stock.svg',
            dataUrl: makeSvgSlipDataUrl(
              'BLOOD BANK STOCK CONFIRMATION',
              'Jinnah Hospital Blood Bank, Canal Road, Lahore',
              'Direct Phone: 042-99231400 | Blood Group: O+',
              'Stock Confirmed: 2 Bags Available / Reservable',
              '#0F5132'
            ),
          },
        },
        status: 'open',
      },
      {
        key: 1700000002002,
        category: 'blood',
        type: 'receiver',
        by: '3630299922233',
        name: 'Bilal Ahmed (Attendant: Usman Ahmed)',
        city: 'Multan',
        title: 'Urgent B- Needed (1 bag)',
        quantity: 1,
        details: 'B- • Nishtar Hospital Blood Bank, Multan • Emergency surgery',
        bloodSos: {
          role: 'receiver',
          bloodGroup: 'B-',
          bags: 1,
          remainingBags: 1,
          bloodBankNameAddress: 'Nishtar Hospital Blood Bank, Multan',
          bloodBankContact: '061-9200231',
          stockConfirmed: true,
          doctorContact: '061-9200231 (Surgery Dept)',
          attendantContact: '0333-6129874',
          urgencyNote: 'Emergency surgery scheduled; Blood Bank confirmed bag reservation upon fee/exchange.',
          prescriptionSlip: {
            fileName: 'rx-bilal-ahmed.svg',
            dataUrl: makeSvgSlipDataUrl(
              'DOCTOR PRESCRIPTION SLIP',
              'Patient: Bilal Ahmed (Emergency Surgery)',
              'Required: 1 Bag B- Whole Blood / Crossmatched',
              'Attendant: Usman Ahmed (0333-6129874)',
              '#b91c1c'
            ),
          },
          requisitionReceipt: {
            fileName: 'nishtar-bloodbank-stock.svg',
            dataUrl: makeSvgSlipDataUrl(
              'BLOOD BANK STOCK CONFIRMATION',
              'Nishtar Hospital Blood Bank, Multan',
              'Direct Phone: 061-9200231 | Blood Group: B-',
              'Reservation Confirmed upon Fee / Exchange',
              '#0F5132'
            ),
          },
        },
        status: 'open',
      },
    ];

    const existingKeys = new Set(existingEntries.map((e) => e.key));
    save('entries', [
      ...existingEntries,
      ...[...demoBloodRequests, ...extraBloodRequests].filter((e) => !existingKeys.has(e.key)),
    ]);
  }

  localStorage.setItem('seed_blood_v1', '1');
  localStorage.setItem('seed_blood_v2', '1');
}

/**
 * Safely seeds 1 active Recipient Ration Request (Shazia Bibi) and
 * 1 active Donor Sponsored Ration Drive (Muhammad Taha Khuwaja) without wiping existing data.
 */
export function seedRationDemoData() {
  const shaziaSlipDataUrl = makeSvgSlipDataUrl(
    'UTILITY STORE QUOTATION SLIP',
    'USC Branch #0412, Township, Lahore (042-35112233)',
    'Applicant: Shazia Bibi | 2x Standard Family Ration Kits',
    '+ Infant & Child Nutrition Pack | Verified & Reserved',
    '#0F5132'
  );

  const extraRationEntries = [
    {
      key: 1700000003003,
      category: 'food',
      type: 'receiver',
      by: '3630255667788',
      name: 'Tariq Javed',
      city: 'Multan',
      title: '3x Large Family Monthly Ration Kit (6+ Members) + Infant Pack',
      quantity: 3,
      remainingKits: 3,
      details: '3 Large Family Kits + Infant & Child Nutrition Pack • USC Utility Store Branch #0819, Cantt Multan',
      contributions: [],
      rationKit: {
        kitId: 'large_family',
        kitLabel: RATION_KITS[1].label,
        contents: RATION_KITS[1].contents,
        kitsCount: 3,
        remainingKits: 3,
        includeInfantPack: true,
        cityArea: 'Cantt, Multan',
        storeName: 'USC Utility Store Branch #0819, Cantt Multan',
        storePhone: '061-4511819',
        quotationSlip: {
          fileName: 'usc-0819-multan-quotation.svg',
          dataUrl: makeSvgSlipDataUrl(
            'UTILITY STORE QUOTATION SLIP',
            'USC Branch #0819, Cantt Multan (061-4511819)',
            'Applicant: Tariq Javed | 3x Large Family Ration Kits',
            '+ Infant & Child Nutrition Pack | Verified & Reserved',
            '#0F5132'
          ),
        },
      },
      status: 'open',
    },
    {
      key: 1700000003004,
      category: 'food',
      type: 'receiver',
      by: '4520377889900',
      name: 'Faisal Raza',
      city: 'Gambat',
      title: '2x Standard Family Monthly Ration Kit (4–5 Members)',
      quantity: 2,
      remainingKits: 2,
      details: '2 Standard Family Kits • USC Utility Store Branch #0214, Station Road Gambat',
      contributions: [],
      rationKit: {
        kitId: 'standard_family',
        kitLabel: RATION_KITS[0].label,
        contents: RATION_KITS[0].contents,
        kitsCount: 2,
        remainingKits: 2,
        includeInfantPack: false,
        cityArea: 'Station Road, Gambat',
        storeName: 'USC Utility Store Branch #0214, Station Road Gambat',
        storePhone: '0243-720214',
        quotationSlip: {
          fileName: 'usc-0214-gambat-quotation.svg',
          dataUrl: makeSvgSlipDataUrl(
            'UTILITY STORE QUOTATION SLIP',
            'USC Branch #0214, Station Road Gambat (0243-720214)',
            'Applicant: Faisal Raza | 2x Standard Family Ration Kits',
            'Verified & Reserved at Utility Store',
            '#0F5132'
          ),
        },
      },
      status: 'open',
    },
    {
      key: 1700000003005,
      category: 'food',
      type: 'receiver',
      by: '3740566778899',
      name: 'Nadia Saleem',
      city: 'Rawalpindi',
      title: '4x Infant & Child Nutrition Pack',
      quantity: 4,
      remainingKits: 4,
      details: '4 Infant & Child Nutrition Packs • USC Utility Store Branch #0531, Satellite Town Rawalpindi',
      contributions: [],
      rationKit: {
        kitId: 'infant_pack',
        kitLabel: RATION_KITS[2].label,
        contents: RATION_KITS[2].contents,
        kitsCount: 4,
        remainingKits: 4,
        includeInfantPack: false,
        cityArea: 'Satellite Town, Rawalpindi',
        storeName: 'USC Utility Store Branch #0531, Satellite Town Rawalpindi',
        storePhone: '051-4411531',
        quotationSlip: {
          fileName: 'usc-0531-rawalpindi-quotation.svg',
          dataUrl: makeSvgSlipDataUrl(
            'UTILITY STORE QUOTATION SLIP',
            'USC Branch #0531, Satellite Town Rawalpindi (051-4411531)',
            'Applicant: Nadia Saleem | 4x Infant & Child Nutrition Pack',
            'Verified & Reserved at Utility Store',
            '#0F5132'
          ),
        },
      },
      status: 'open',
    },
  ];

  if (localStorage.getItem('seed_ration_v1')) {
    let existing = load('entries');
    let changed = false;

    if (!localStorage.getItem('seed_ration_v2')) {
      const existingKeys = new Set(existing.map((e) => e.key));
      const toAdd = extraRationEntries.filter((e) => !existingKeys.has(e.key));
      if (toAdd.length > 0) {
        existing = [...existing, ...toAdd];
        changed = true;
      }
      localStorage.setItem('seed_ration_v2', '1');
    }

    const shaziaEntry = existing.find((e) => e.key === 1700000003001);
    if (
      shaziaEntry?.rationKit?.quotationSlip?.dataUrl &&
      shaziaEntry.rationKit.quotationSlip.dataUrl !== shaziaSlipDataUrl
    ) {
      existing = existing.map((e) =>
        e.key === 1700000003001
          ? {
              ...e,
              rationKit: {
                ...e.rationKit,
                quotationSlip: { ...e.rationKit.quotationSlip, dataUrl: shaziaSlipDataUrl },
              },
            }
          : e
      );
      changed = true;
    }

    // Reconcile any unlinked contribution from Muhammad Taha Khuwaja on Shazia Bibi's seeded request
    const shaziaNow = existing.find((e) => e.key === 1700000003001);
    const lahoreDrive = existing.find(
      (e) => e.category === 'food' && e.type === 'donor' && e.by === '3520255500011'
    );
    const unlinkedTahaContribs = (shaziaNow?.contributions || []).filter(
      (c) =>
        c.donorCnic === '3520255500011' &&
        !c.linkedOfferKey &&
        (c.status === 'arranged_pending' || c.status === 'COMPLETED')
    );

    if (lahoreDrive && unlinkedTahaContribs.length > 0) {
      const deductKits = unlinkedTahaContribs.reduce(
        (sum, c) => sum + Number(c.kitsSponsored || 0),
        0
      );
      existing = existing.map((e) => {
        if (e.key === 1700000003001) {
          return {
            ...e,
            contributions: (e.contributions || []).map((c) =>
              c.donorCnic === '3520255500011' &&
              !c.linkedOfferKey &&
              (c.status === 'arranged_pending' || c.status === 'COMPLETED')
                ? { ...c, linkedOfferKey: lahoreDrive.key }
                : c
            ),
          };
        }
        if (e.key === lahoreDrive.key) {
          const prevRem = Number(e.rationKit?.remainingKits ?? e.remainingKits ?? e.rationKit?.kitsCount ?? 5);
          const nextRem = Math.max(0, prevRem - deductKits);
          return {
            ...e,
            status: nextRem === 0 ? 'FULFILLED' : 'Partially Claimed',
            remainingKits: nextRem,
            rationKit: { ...e.rationKit, remainingKits: nextRem },
          };
        }
        return e;
      });
      changed = true;
    }

    if (changed) save('entries', existing);
    return;
  }

  const existingUsers = load('users');
  const existingCnics = new Set(existingUsers.map((u) => u.cnic));
  const shaziaUser = {
    name: 'Shazia Bibi',
    email: 'shazia.demo@amaanat.pk',
    cnic: '3520277711144',
    phone: '0300-7711223',
    city: 'Lahore',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0300-7711223' },
    cnicDocs: { front: null, back: null },
    family: { fatherCnic: '3520200000071', motherCnic: '3520200000072', spouseCnic: '', childrenCnics: [] },
    accountStatus: 'VERIFIED',
    ngoVerification: null,
    zakatEligibility: { nisab: 159214, netWealth: 12000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    otpVerified: true,
    completedDeliveries: 0,
    trustScore: 100,
    reviewFlag: { flagged: false, reason: '' },
  };
  if (!existingCnics.has(shaziaUser.cnic)) {
    save('users', [...existingUsers, shaziaUser]);
  }

  const demoRationEntries = [
    {
      key: 1700000003001,
      category: 'food',
      type: 'receiver',
      by: '3520277711144',
      name: 'Shazia Bibi',
      city: 'Lahore',
      title: '2 Standard Family Monthly Ration Kits + Infant Pack',
      quantity: 2,
      details: '2 Standard Family Kits + Infant & Child Nutrition Pack • USC Utility Store Branch #0412, Township, Lahore',
      rationKit: {
        kitId: 'standard_family',
        kitLabel: RATION_KITS[0].label,
        contents: RATION_KITS[0].contents,
        kitsCount: 2,
        remainingKits: 2,
        includeInfantPack: true,
        cityArea: 'Township, Lahore',
        storeName: 'USC Utility Store Branch #0412, Township, Lahore',
        storePhone: '042-35112233',
        quotationSlip: {
          fileName: 'usc-0412-shazia-quotation.svg',
          dataUrl: makeSvgSlipDataUrl(
            'UTILITY STORE QUOTATION SLIP',
            'USC Branch #0412, Township, Lahore (042-35112233)',
            'Applicant: Shazia Bibi | 2x Standard Family Ration Kits',
            '+ Infant & Child Nutrition Pack | Verified & Reserved',
            '#0F5132'
          ),
        },
      },
      status: 'open',
    },
    {
      key: 1700000003002,
      category: 'food',
      type: 'donor',
      by: '3520255500011',
      name: 'Muhammad Taha Khuwaja',
      city: 'Lahore',
      title: '5 Standard Family Monthly Ration Kits (Utility Store Drive)',
      quantity: 5,
      details: '5 Standard Family Kits via Government Utility Store • Lahore',
      rationKit: {
        kitId: 'standard_family',
        kitLabel: RATION_KITS[0].label,
        contents: RATION_KITS[0].contents,
        kitsCount: 5,
        remainingKits: 5,
        includeInfantPack: false,
        cityArea: 'Lahore',
        storeName: 'Government Utility Store',
        fulfillmentMode: 'utility_store',
      },
      status: 'open',
    },
  ];

  const existingEntries = load('entries');
  const existingKeys = new Set(existingEntries.map((e) => e.key));
  save('entries', [
    ...existingEntries,
    ...[...demoRationEntries, ...extraRationEntries].filter((e) => !existingKeys.has(e.key)),
  ]);

  localStorage.setItem('seed_ration_v1', '1');
  localStorage.setItem('seed_ration_v2', '1');
}

/**
 * Safely seeds 1 Demo Volunteer (Bilal Ahmed), 2 Active Receiver Clothes Requests
 * (Ayesha Bibi with active Volunteer delivery + Kamran Ali), and 1 Active Donor Wardrobe Drive.
 */
export function seedClothesDemoData() {
  if (localStorage.getItem('seed_clothes_v1')) return;

  const existingUsers = load('users');
  const existingCnics = new Set(existingUsers.map((u) => u.cnic));
  const clothesDemoUsers = [
    {
      name: 'Bilal Ahmed',
      email: 'bilal.volunteer@amaanat.pk',
      cnic: '3520299944411',
      phone: '0300-9944112',
      city: 'Lahore',
      role: 'volunteer',
      isSyed: false,
      paymentDetails: null,
      cnicDocs: { front: null, back: null },
      family: { fatherCnic: '3520200000081', motherCnic: '3520200000082', spouseCnic: '', childrenCnics: [] },
      accountStatus: 'VERIFIED',
      isVerified: true,
      ngoVerification: null,
      zakatEligibility: null,
      shariahDeclared: false,
      otpVerified: true,
      completedDeliveries: 14,
      rating: 4.9,
      averageRating: 4.9,
      ratingSum: 68.6,
      ratingCount: 14,
      transportMode: 'motorbike',
      maxWeightKg: 15,
      trustScore: 100,
      reviewFlag: { flagged: false, reason: '' },
    },
    {
      name: 'Kamran Ali',
      email: 'kamran.demo@amaanat.pk',
      cnic: '3630277889911',
      phone: '0302-7788991',
      city: 'Multan',
      role: 'receiver',
      isSyed: false,
      paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0302-7788991' },
      cnicDocs: { front: null, back: null },
      family: { fatherCnic: '3630200000091', motherCnic: '3630200000092', spouseCnic: '', childrenCnics: [] },
      accountStatus: 'VERIFIED',
      isVerified: true,
      ngoVerification: null,
      zakatEligibility: { nisab: 159214, netWealth: 10000, eligible: true, zakatDue: 0 },
      shariahDeclared: true,
      otpVerified: true,
      completedDeliveries: 0,
      trustScore: 100,
      reviewFlag: { flagged: false, reason: '' },
    },
  ];
  const newUsers = clothesDemoUsers.filter((u) => !existingCnics.has(u.cnic));
  if (newUsers.length > 0) {
    save('users', [...existingUsers, ...newUsers]);
  }

  const donorPreviewDataUrl = makeSvgSlipDataUrl(
    'BRAND NEW WARDROBE DRIVE',
    'Donor: Muhammad Taha Khuwaja • Lahore',
    '4x Winter Blankets & Bedding Packs (Heavy Quilts)',
    'Condition: Brand New Sealed | Ready for Volunteer Pickup',
    '#0F5132'
  );

  const demoClothesEntries = [
    {
      key: 1700000004001,
      category: 'clothes',
      type: 'receiver',
      by: '3630244455566',
      name: 'Ayesha Bibi',
      city: 'Johar Town, Lahore',
      matchedBy: '3520255500011',
      donorCnics: ['3520255500011'],
      title: '2x Winter Blankets & Bedding Pack + 1x Kids Bundle',
      quantity: 3,
      remainingPacks: 0,
      details: '2 Winter Blankets & Bedding Packs + 1 Kids & School Wear Bundle • Johar Town, Lahore',
      clothesKit: {
        kitId: 'winter_bedding',
        kitLabel: CLOTHES_KITS[3].label,
        contents: CLOTHES_KITS[3].contents,
        packsCount: 3,
        remainingPacks: 0,
        includeKidsBundle: true,
        cityArea: 'Johar Town, Lahore',
        condition: 'Brand New / Gently Used',
        urgencyNote: 'Active Volunteer delivery in transit for winter bedding & kids school wear.',
      },
      delivery: {
        volunteerCnic: '3520299944411',
        volunteerName: 'Bilal Ahmed',
        deliveryOtp: '482910',
        stage: 'IN_TRANSIT',
        assignedAt: new Date(Date.now() - 3600 * 1000).toISOString(),
        pickedUpAt: new Date(Date.now() - 1800 * 1000).toISOString(),
        pickupPhoto: null,
        deliveryPhoto: null,
        issueReported: { reported: false, reason: '', reportedAt: null },
      },
      status: 'IN_TRANSIT',
    },
    {
      key: 1700000004002,
      category: 'clothes',
      type: 'receiver',
      by: '3630277889911',
      name: 'Kamran Ali',
      city: 'Multan',
      title: '3x Seasonal Adult Clothing Pack (Men / Women)',
      quantity: 3,
      remainingPacks: 3,
      details: '3 Seasonal Adult Clothing Packs (Sizes S–XL) • Shah Rukn-e-Alam, Multan',
      contributions: [],
      clothesKit: {
        kitId: 'adult_seasonal',
        kitLabel: CLOTHES_KITS[0].label,
        contents: CLOTHES_KITS[0].contents,
        packsCount: 3,
        remainingPacks: 3,
        sizeRange: 'M–L',
        cityArea: 'Shah Rukn-e-Alam, Multan',
        condition: 'Brand New or Freshly Washed',
        urgencyNote: 'Winter shawls and Shalwar Kameez needed for 3 adults.',
      },
      status: 'open',
    },
    {
      key: 1700000004003,
      category: 'clothes',
      type: 'donor',
      by: '3520255500011',
      name: 'Muhammad Taha Khuwaja',
      city: 'Lahore',
      title: '4x Winter Blankets & Bedding Pack (Brand New)',
      quantity: 4,
      remainingPacks: 4,
      details: '4 Winter Blankets & Bedding Packs • Brand New • Lahore',
      claims: [],
      clothesKit: {
        kitId: 'winter_bedding',
        kitLabel: CLOTHES_KITS[3].label,
        contents: CLOTHES_KITS[3].contents,
        packsCount: 4,
        remainingPacks: 4,
        cityArea: 'Lahore',
        condition: 'Brand New',
        itemPreview: {
          fileName: 'taha-winter-bedding-drive.svg',
          dataUrl: donorPreviewDataUrl,
        },
      },
      status: 'open',
    },
  ];

  const existingEntries = load('entries');
  const existingKeys = new Set(existingEntries.map((e) => e.key));
  save('entries', [
    ...existingEntries,
    ...demoClothesEntries.filter((e) => !existingKeys.has(e.key)),
  ]);

  localStorage.setItem('seed_clothes_v1', '1');
}

/**
 * Safely seeds 2 Active Patient Requests (Fatima Noor + Abdul Rehman)
 * and 1 Active Donor Medicine & Equipment Drive (Muhammad Taha Khuwaja)
 * without wiping existing localStorage data.
 */
export function seedMedicalDemoData() {
  if (localStorage.getItem('seed_medical_v1')) return;

  const existingUsers = load('users');
  const existingCnics = new Set(existingUsers.map((u) => u.cnic));
  const medicalDemoUsers = [
    {
      name: 'Fatima Noor',
      email: 'fatima.demo@amaanat.pk',
      cnic: '3520266778899',
      phone: '0300-6677889',
      city: 'Lahore',
      role: 'receiver',
      isSyed: false,
      paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0300-6677889' },
      cnicDocs: { front: null, back: null },
      family: { fatherCnic: '3520200000101', motherCnic: '3520200000102', spouseCnic: '', childrenCnics: [] },
      accountStatus: 'VERIFIED',
      isVerified: true,
      ngoVerification: null,
      zakatEligibility: { nisab: 159214, netWealth: 10000, eligible: true, zakatDue: 0 },
      shariahDeclared: true,
      otpVerified: true,
      completedDeliveries: 0,
      trustScore: 100,
      reviewFlag: { flagged: false, reason: '' },
    },
    {
      name: 'Abdul Rehman',
      email: 'abdulrehman.demo@amaanat.pk',
      cnic: '3740511223344',
      phone: '0313-1122334',
      city: 'Rawalpindi',
      role: 'receiver',
      isSyed: false,
      paymentDetails: { paymentMethod: 'easypaisa', accountNumber: '0313-1122334' },
      cnicDocs: { front: null, back: null },
      family: { fatherCnic: '3740500000111', motherCnic: '3740500000112', spouseCnic: '', childrenCnics: [] },
      accountStatus: 'VERIFIED',
      isVerified: true,
      ngoVerification: null,
      zakatEligibility: { nisab: 159214, netWealth: 14000, eligible: true, zakatDue: 0 },
      shariahDeclared: true,
      otpVerified: true,
      completedDeliveries: 0,
      trustScore: 100,
      reviewFlag: { flagged: false, reason: '' },
    },
  ];

  const newUsers = medicalDemoUsers.filter((u) => !existingCnics.has(u.cnic));
  if (newUsers.length > 0) {
    save('users', [...existingUsers, ...newUsers]);
  }

  const fatimaEstimateSvg = makeSvgSlipDataUrl(
    'HOSPITAL SURGERY ESTIMATE',
    'Patient: Fatima Noor • Jinnah Hospital Lahore',
    'Surgery & Emergency Ward Estimate: PKR 45,000',
    'Verified JazzCash: 0300-6677889 | Zakat Eligible',
    '#0F5132'
  );

  const abdulRxSvg = makeSvgSlipDataUrl(
    'DOCTOR PRESCRIPTION SLIP',
    'Patient: Abdul Rehman • Holy Family Hospital',
    'Monthly Diabetes Insulin & Cardiac Care Pack (1.5 kg)',
    'Estimated Cost: PKR 8,500 | Funds OR Medicine Delivery',
    '#0B5ED7'
  );

  const tahaKitSvg = makeSvgSlipDataUrl(
    'DONOR MEDICINE & DEVICE DRIVE',
    'Donor: Muhammad Taha Khuwaja • Lahore',
    '3x Unopened Monthly Insulin & Glucometer Kits (~2 kg)',
    'Expiry: 2027-11-30 | Sealed Manufacturer Packaging',
    '#0F5132'
  );

  const demoMedicalEntries = [
    {
      key: 1700000005001,
      category: 'medical',
      type: 'receiver',
      by: '3520266778899',
      name: 'Fatima Noor',
      city: 'Johar Town, Lahore',
      title: 'Surgery & Hospital Bills — Jinnah Hospital Lahore',
      quantity: 45000,
      goalAmount: 45000,
      confirmedAmount: 0,
      pendingAmount: 0,
      zakatEligible: true,
      fundType: 'zakat',
      paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0300-6677889' },
      details: 'Urgent surgical procedure & ward expenses at Jinnah Hospital Lahore • Johar Town, Lahore',
      medicalProof: {
        fileName: 'fatima-jinnah-hospital-estimate.svg',
        fileType: 'image/svg+xml',
        dataUrl: fatimaEstimateSvg,
      },
      paymentProofs: [],
      shipments: [],
      medicalAid: {
        careTypeId: 'surgery_hospital',
        careTypeLabel: MEDICAL_CARE_TYPES[1].label,
        contents: MEDICAL_CARE_TYPES[1].contents,
        hospitalName: 'Jinnah Hospital Lahore',
        cityArea: 'Johar Town, Lahore',
        fulfillmentMode: 'funds',
        estimatedWeightKg: 0,
        zakatEligible: true,
        prescriptionProof: {
          fileName: 'fatima-jinnah-hospital-estimate.svg',
          dataUrl: fatimaEstimateSvg,
        },
      },
      status: 'open',
    },
    {
      key: 1700000005002,
      category: 'medical',
      type: 'receiver',
      by: '3740511223344',
      name: 'Abdul Rehman',
      city: 'Satellite Town, Rawalpindi',
      title: 'Prescription Medicines & Monthly Packs — Holy Family Hospital',
      quantity: 8500,
      goalAmount: 8500,
      confirmedAmount: 0,
      pendingAmount: 0,
      zakatEligible: true,
      fundType: 'zakat',
      paymentDetails: { paymentMethod: 'easypaisa', accountNumber: '0313-1122334' },
      details: 'Monthly prescription insulin & cardiac medicines • Holy Family Hospital, Rawalpindi',
      medicalProof: {
        fileName: 'abdul-rehman-holy-family-rx.svg',
        fileType: 'image/svg+xml',
        dataUrl: abdulRxSvg,
      },
      paymentProofs: [],
      shipments: [],
      medicalAid: {
        careTypeId: 'prescription_medicines',
        careTypeLabel: MEDICAL_CARE_TYPES[0].label,
        contents: MEDICAL_CARE_TYPES[0].contents,
        hospitalName: 'Holy Family Hospital, Rawalpindi',
        cityArea: 'Satellite Town, Rawalpindi',
        fulfillmentMode: 'both',
        estimatedWeightKg: 1.5,
        zakatEligible: true,
        prescriptionProof: {
          fileName: 'abdul-rehman-holy-family-rx.svg',
          dataUrl: abdulRxSvg,
        },
      },
      status: 'open',
    },
    {
      key: 1700000005003,
      category: 'medical',
      type: 'donor',
      by: '3520255500011',
      name: 'Muhammad Taha Khuwaja',
      city: 'Lahore',
      title: '3x Unopened Monthly Insulin & Glucometer Kits',
      quantity: 3,
      remainingPacks: 3,
      remainingKits: 3,
      details: '3 Unopened Monthly Insulin & Glucometer Kits • Expiry: 2027-11-30 • ~2 kg • Lahore',
      claims: [],
      medicalAid: {
        careTypeId: 'medical_equipment',
        secondaryCareTypeId: 'prescription_medicines',
        careTypeLabel: 'Medical Devices & Prescription Medicines',
        contents: '3 Unopened Monthly Insulin & Glucometer Kits (Sealed Manufacturer Pack)',
        packsCount: 3,
        remainingPacks: 3,
        expiryDate: '2027-11-30',
        estimatedWeightKg: 2,
        cityArea: 'Lahore',
        condition: 'Unopened & Sealed',
        itemPreview: {
          fileName: 'taha-insulin-glucometer-kits.svg',
          dataUrl: tahaKitSvg,
        },
      },
      status: 'open',
    },
  ];

  const existingEntries = load('entries');
  const existingKeys = new Set(existingEntries.map((e) => e.key));
  save('entries', [
    ...existingEntries,
    ...demoMedicalEntries.filter((e) => !existingKeys.has(e.key)),
  ]);

  localStorage.setItem('seed_medical_v1', '1');
}

export const DEMO_ACCOUNTS = [
  {
    label: 'NGO Admin',
    name: 'Amaanat NGO Admin',
    role: 'admin',
    email: 'admin@amaanat.pk',
    cnic: '0000000000001',
    phone: '0300-0000001',
    city: 'Lahore',
    passwordPlain: 'Admin@1234',
  },
  {
    label: 'Ayesha Bibi (Zakat Recipient)',
    name: 'Ayesha Bibi',
    role: 'receiver',
    email: 'ayesha.demo@amaanat.pk',
    cnic: '3630244455566',
    phone: '0345-7788990',
    city: 'Multan',
    isSyed: false,
    paymentDetails: { paymentMethod: 'easypaisa', accountNumber: '0345-7788990' },
    zakatEligibility: { nisab: 159214, netWealth: 8000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    label: 'Syed Hassan Ali (General Fund)',
    name: 'Syed Hassan Ali',
    role: 'receiver',
    email: 'syedhassan.demo@amaanat.pk',
    cnic: '3740599988877',
    phone: '0312-9988776',
    city: 'Rawalpindi',
    isSyed: true,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0312-9988776' },
    zakatEligibility: null,
    shariahDeclared: false,
    passwordPlain: 'Test@1234',
  },
  {
    label: 'Tariq Mehmood (Blood Recipient)',
    name: 'Zainab Tariq (Attendant: Tariq Mehmood)',
    role: 'receiver',
    email: 'tariq.demo@amaanat.pk',
    cnic: '3520288811122',
    phone: '0300-8451290',
    city: 'Lahore',
    isSyed: false,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0300-8451290' },
    zakatEligibility: null,
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
];

const EXTRA_SEEDED_USERS = [
  {
    name: 'Muhammad Usman',
    email: 'usman.demo@amaanat.pk',
    cnic: '3520211122233',
    phone: '0301-4455667',
    city: 'Lahore',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0301-4455667' },
    zakatEligibility: { nisab: 159214, netWealth: 15000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Jamia Masjid Noor Committee',
    email: 'masjidnoor.demo@amaanat.pk',
    cnic: '3520177788899',
    phone: '0321-5544332',
    city: 'Lahore',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'bank', accountNumber: 'PK36SCBL0000001123456702' },
    zakatEligibility: null,
    shariahDeclared: false,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Bilal Ahmed (Attendant: Usman Ahmed)',
    email: 'usman.ahmed@amaanat.pk',
    cnic: '3630299922233',
    phone: '0333-6129874',
    city: 'Multan',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'easypaisa', accountNumber: '0333-6129874' },
    zakatEligibility: null,
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Shazia Bibi',
    email: 'shazia.demo@amaanat.pk',
    cnic: '3520277711144',
    phone: '0300-7711223',
    city: 'Lahore',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0300-7711223' },
    zakatEligibility: { nisab: 159214, netWealth: 12000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Ruqayya Bibi',
    email: 'ruqayya.demo@amaanat.pk',
    cnic: '3310011223344',
    phone: '0300-4112233',
    city: 'Faisalabad',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0300-4112233' },
    zakatEligibility: { nisab: 159214, netWealth: 11000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Hamza Khan',
    email: 'hamza.demo@amaanat.pk',
    cnic: '1730144556677',
    phone: '0345-8899001',
    city: 'Peshawar',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'easypaisa', accountNumber: '0345-8899001' },
    zakatEligibility: { nisab: 159214, netWealth: 9500, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Tariq Javed',
    email: 'tariq.javed@amaanat.pk',
    cnic: '3630255667788',
    phone: '0301-5566778',
    city: 'Multan',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'bank', accountNumber: 'PK42MEZN0000001122334455' },
    zakatEligibility: null,
    shariahDeclared: false,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Nadia Saleem',
    email: 'nadia.demo@amaanat.pk',
    cnic: '3740566778899',
    phone: '0321-6677889',
    city: 'Rawalpindi',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0321-6677889' },
    zakatEligibility: { nisab: 159214, netWealth: 14000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Faisal Raza',
    email: 'faisal.demo@amaanat.pk',
    cnic: '4520377889900',
    phone: '0332-5544331',
    city: 'Gambat',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'easypaisa', accountNumber: '0332-5544331' },
    zakatEligibility: { nisab: 159214, netWealth: 8000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Bilal Ahmed',
    email: 'bilal.volunteer@amaanat.pk',
    cnic: '3520299944411',
    phone: '0300-9944112',
    city: 'Lahore',
    role: 'volunteer',
    isSyed: false,
    paymentDetails: null,
    zakatEligibility: null,
    shariahDeclared: false,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Kamran Ali',
    email: 'kamran.demo@amaanat.pk',
    cnic: '3630277889911',
    phone: '0302-7788991',
    city: 'Multan',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0302-7788991' },
    zakatEligibility: { nisab: 159214, netWealth: 10000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Fatima Noor',
    email: 'fatima.demo@amaanat.pk',
    cnic: '3520266778899',
    phone: '0300-6677889',
    city: 'Lahore',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'jazzcash', accountNumber: '0300-6677889' },
    zakatEligibility: { nisab: 159214, netWealth: 10000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
  {
    name: 'Abdul Rehman',
    email: 'abdulrehman.demo@amaanat.pk',
    cnic: '3740511223344',
    phone: '0313-1122334',
    city: 'Rawalpindi',
    role: 'receiver',
    isSyed: false,
    paymentDetails: { paymentMethod: 'easypaisa', accountNumber: '0313-1122334' },
    zakatEligibility: { nisab: 159214, netWealth: 14000, eligible: true, zakatDue: 0 },
    shariahDeclared: true,
    passwordPlain: 'Test@1234',
  },
];

/**
 * Ensures every pre-seeded demo account has a valid SHA-256 password hash in localStorage.
 */
export async function ensureSeededUserPasswords() {
  const adminHash = await hashText('Admin@1234');
  const testHash = await hashText('Test@1234');
  const allSeeded = [...DEMO_ACCOUNTS, ...EXTRA_SEEDED_USERS];

  const existingUsers = load('users');
  const byCnic = new Map(existingUsers.map((u) => [u.cnic, u]));

  for (const seed of allSeeded) {
    const hash = seed.role === 'admin' ? adminHash : testHash;
    const prev = byCnic.get(seed.cnic);
    if (prev) {
      byCnic.set(seed.cnic, {
        ...prev,
        email: prev.email || seed.email,
        role: seed.role,
        password: seed.role === 'admin' || !prev.password ? hash : prev.password,
      });
    } else {
      byCnic.set(seed.cnic, {
        name: seed.name,
        email: seed.email,
        cnic: seed.cnic,
        phone: seed.phone,
        city: seed.city,
        role: seed.role,
        isSyed: Boolean(seed.isSyed),
        paymentDetails: seed.paymentDetails || null,
        cnicDocs: { front: null, back: null },
        family: { fatherCnic: '3520200000091', motherCnic: '3520200000092', spouseCnic: '', childrenCnics: [] },
        accountStatus: 'VERIFIED',
        ngoVerification: null,
        zakatEligibility: seed.zakatEligibility || null,
        shariahDeclared: Boolean(seed.shariahDeclared),
        otpVerified: true,
        completedDeliveries: 0,
        trustScore: 100,
        reviewFlag: { flagged: false, reason: '' },
        password: hash,
      });
    }
  }

  save('users', Array.from(byCnic.values()));
}

export function generateStoreVoucherPin() {
  return `USC-${Math.floor(100000 + Math.random() * 900000)}`;
}

export function isDuplicateTid(rawTid) {
  const clean = String(rawTid || '').trim().toLowerCase();
  if (!clean) return false;
  return load('entries').some((item) => {
    if (item.paymentProof?.tid?.toLowerCase() === clean) return true;
    if ((item.paymentProofs || []).some((p) => p.tid?.toLowerCase() === clean)) return true;
    if ((item.medicalContributions || []).some((c) => c.tid?.toLowerCase() === clean)) return true;
    return false;
  });
}

export function incrementRecipientDenialCount(recipientCnic) {
  if (!recipientCnic) return 0;
  const allUsers = load('users');
  let nextCount = 1;
  const updated = allUsers.map((u) => {
    if (u.cnic !== recipientCnic) return u;
    nextCount = (u.denialCount || 0) + 1;
    return { ...u, denialCount: nextCount };
  });
  save('users', updated);
  return nextCount;
}

/**
 * Increments fraudStrikes on a Donor CNIC record; deducts 25% trustScore, resets probation, auto-suspends at 3 strikes.
 */
export function recordDonorFraudStrike(donorCnic, reason = 'Fake or invalid receipt reported') {
  const cleanTarget = cleanCnic(donorCnic);
  let updatedDonor = null;

  const updatedUsers = load('users').map((u) => {
    if (u.cnic !== cleanTarget) return u;
    const nextStrikes = (u.fraudStrikes || 0) + 1;
    const autoSuspend = nextStrikes >= 3;
    const nextTrust = Math.max(0, (u.trustScore ?? 100) - 25);
    updatedDonor = {
      ...u,
      fraudStrikes: nextStrikes,
      trustScore: nextTrust,
      conductWarning: true,
      conductWarningReason: reason,
      probationCleanCount: 0,
      isSuspended: Boolean(u.isSuspended || autoSuspend),
      suspended: Boolean(u.suspended || autoSuspend),
      suspensionReason: autoSuspend
        ? `Auto-suspended after ${nextStrikes}/3 fraud strikes: ${reason}`
        : u.suspensionReason,
      volunteerFlag: {
        flagged: true,
        reason: `Fraud Strike ${nextStrikes}/3: ${reason}`,
        flaggedAt: new Date().toISOString(),
      },
    };
    return updatedDonor;
  });

  save('users', updatedUsers);
  return updatedDonor;
}

/**
 * Admin Action 1: Uphold an existing strike (or add one if 0) and issue a Conduct Warning.
 */
export function upholdDonorStrike(donorCnic, reason = 'Conduct warning issued by NGO Admin.') {
  const cleanTarget = cleanCnic(donorCnic);
  let updatedDonor = null;

  const updatedUsers = load('users').map((u) => {
    if (u.cnic !== cleanTarget) return u;
    const currentStrikes = u.fraudStrikes || 0;
    const nextStrikes = currentStrikes === 0 ? 1 : currentStrikes;
    const nextTrust = currentStrikes === 0
      ? Math.max(0, (u.trustScore ?? 100) - 25)
      : Math.min(u.trustScore ?? 100, Math.max(0, 100 - nextStrikes * 25));
    const autoSuspend = nextStrikes >= 3;

    updatedDonor = {
      ...u,
      fraudStrikes: nextStrikes,
      trustScore: nextTrust,
      conductWarning: true,
      conductWarningReason: reason,
      probationCleanCount: 0,
      isSuspended: Boolean(u.isSuspended || autoSuspend),
      suspended: Boolean(u.suspended || autoSuspend),
      suspensionReason: autoSuspend
        ? `Suspended after ${nextStrikes}/3 upheld strikes: ${reason}`
        : u.suspensionReason,
    };
    return updatedDonor;
  });

  save('users', updatedUsers);
  return updatedDonor;
}

/**
 * Admin Action 2: Block a specific Donor CNIC from viewing/responding to a specific Recipient's requests.
 */
export function blockDonorForRecipient(recipientCnic, donorCnic) {
  const cleanRec = cleanCnic(recipientCnic);
  const cleanDon = cleanCnic(donorCnic);
  if (!cleanRec || !cleanDon) return;

  const updatedUsers = load('users').map((u) => {
    if (u.cnic !== cleanRec) return u;
    const existing = u.blockedDonorCnics || [];
    if (existing.includes(cleanDon)) return u;
    return { ...u, blockedDonorCnics: [...existing, cleanDon] };
  });
  save('users', updatedUsers);
}

export function isDonorBlockedByRecipient(recipientCnic, donorCnic) {
  const cleanRec = cleanCnic(recipientCnic);
  const cleanDon = cleanCnic(donorCnic);
  if (!cleanRec || !cleanDon) return false;
  const recipient = load('users').find((u) => u.cnic === cleanRec);
  return Boolean((recipient?.blockedDonorCnics || []).includes(cleanDon));
}

/**
 * Admin Action 3: Dismiss a mistaken report, clear 1 strike, and restore trustScore (+25%).
 */
export function dismissDonorStrike(donorCnic) {
  const cleanTarget = cleanCnic(donorCnic);
  let updatedDonor = null;

  const updatedUsers = load('users').map((u) => {
    if (u.cnic !== cleanTarget) return u;
    const nextStrikes = Math.max(0, (u.fraudStrikes || 0) - 1);
    const nextTrust = Math.min(100, (u.trustScore ?? 75) + 25);
    const clearWarning = nextStrikes === 0;
    updatedDonor = {
      ...u,
      fraudStrikes: nextStrikes,
      trustScore: nextTrust,
      conductWarning: !clearWarning,
      ...(clearWarning
        ? {
          conductWarningReason: '',
          probationCleanCount: 0,
          volunteerFlag: { flagged: false, reason: '' },
        }
        : {}),
      ...(nextStrikes < 3 && (u.suspensionReason || '').startsWith('Auto-suspended')
        ? { isSuspended: false, suspended: false, suspensionReason: '' }
        : {}),
    };
    return updatedDonor;
  });

  save('users', updatedUsers);
  return updatedDonor;
}

/**
 * Record a verified, confirmed donation for a Donor.
 * On 1-2 strike Conduct Probation, 3 clean confirmed donations unlock the certificate and clear warnings.
 */
export function recordVerifiedDonationForDonor(donorCnic) {
  const cleanTarget = cleanCnic(donorCnic);
  if (!cleanTarget) return null;
  let updatedDonor = null;

  const updatedUsers = load('users').map((u) => {
    if (u.cnic !== cleanTarget) return u;
    const nextVerified = (u.verifiedDonationsCount || 0) + 1;
    const strikes = u.fraudStrikes || 0;
    const isProbation = strikes > 0 && strikes < 3 && !(u.isSuspended || u.suspended);

    if (isProbation) {
      const nextClean = (u.probationCleanCount || 0) + 1;
      if (nextClean >= 3) {
        updatedDonor = {
          ...u,
          verifiedDonationsCount: nextVerified,
          probationCleanCount: 0,
          fraudStrikes: 0,
          conductWarning: false,
          conductWarningReason: '',
          trustScore: 100,
          volunteerFlag: { flagged: false, reason: '' },
        };
      } else {
        updatedDonor = {
          ...u,
          verifiedDonationsCount: nextVerified,
          probationCleanCount: nextClean,
        };
      }
    } else {
      updatedDonor = {
        ...u,
        verifiedDonationsCount: nextVerified,
      };
    }
    return updatedDonor;
  });

  save('users', updatedUsers);
  return updatedDonor;
}

/**
 * NGO Admin action to suspend or reinstate a Donor CNIC.
 */
export function setUserSuspensionByCnic(targetCnic, shouldSuspend, reason = '') {
  const cleanTarget = cleanCnic(targetCnic);
  const updatedUsers = load('users').map((u) => {
    if (u.cnic !== cleanTarget) return u;
    return {
      ...u,
      isSuspended: shouldSuspend,
      suspended: shouldSuspend,
      suspensionReason: shouldSuspend ? reason || 'Suspended by NGO Admin.' : '',
      ...(shouldSuspend
        ? {}
        : {
          fraudStrikes: 0,
          conductWarning: false,
          conductWarningReason: '',
          probationCleanCount: 0,
          trustScore: 100,
          volunteerFlag: { flagged: false, reason: '' },
        }),
    };
  });
  save('users', updatedUsers);
}
