import { cleanCnic, isValidCnic, isValidPkPhone } from './storage.js';

export const SILVER_NISAB_GRAMS = 612.36;

/**
 * Computes Silver Nisab, Net Wealth, Zakat eligibility, and 2.5% Zakat due.
 */
export function calculateZakat({
  salary = 0,
  savings = 0,
  goldAssets = 0,
  expenses = 0,
  silverRate = 260,
}) {
  const totalAssets = Number(salary || 0) + Number(savings || 0) + Number(goldAssets || 0);
  const totalExpenses = Number(expenses || 0);
  const nisab = Math.round(SILVER_NISAB_GRAMS * Number(silverRate || 260));
  const netWealth = Math.round(totalAssets - totalExpenses);
  const eligible = netWealth < nisab;
  const zakatDue = eligible ? 0 : Math.round(netWealth * 0.025);

  return {
    totalAssets,
    expenses: totalExpenses,
    nisab,
    netWealth,
    eligible,
    zakatDue,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Validates all CNICs entered during registration:
 * - Father and Mother CNICs are mandatory unless parentFallback marks them deceased/unavailable.
 * - Spouse and Children CNICs are optional, but validated if provided.
 * - Blocks self-duplication and duplicate CNICs across any two fields.
 */
export function validateAndNormalizeFamily({
  ownCnic,
  fatherCnic = '',
  motherCnic = '',
  spouseCnic = '',
  childrenCnics = [],
  parentFallback = { enabled: false, unavailableParent: 'father' },
}) {
  const self = cleanCnic(ownCnic);
  const father = cleanCnic(fatherCnic);
  const mother = cleanCnic(motherCnic);
  const spouse = cleanCnic(spouseCnic);
  const children = childrenCnics.map(cleanCnic).filter(Boolean);

  const fallbackOn = Boolean(parentFallback?.enabled);
  const unavailable = parentFallback?.unavailableParent || 'father';

  const fatherRequired = !fallbackOn || unavailable === 'mother';
  const motherRequired = !fallbackOn || unavailable === 'father';

  if (fatherRequired && !isValidCnic(father)) {
    throw new Error("Father's CNIC is required and must be a valid 13-digit CNIC (XXXXX-XXXXXXX-X).");
  }
  if (!fatherRequired && father && !isValidCnic(father)) {
    throw new Error("Father's CNIC (if entered) must be a valid 13-digit CNIC (XXXXX-XXXXXXX-X).");
  }

  if (motherRequired && !isValidCnic(mother)) {
    throw new Error("Mother's CNIC is required and must be a valid 13-digit CNIC (XXXXX-XXXXXXX-X).");
  }
  if (!motherRequired && mother && !isValidCnic(mother)) {
    throw new Error("Mother's CNIC (if entered) must be a valid 13-digit CNIC (XXXXX-XXXXXXX-X).");
  }

  if (spouse && !isValidCnic(spouse)) {
    throw new Error("Spouse's CNIC must be a valid 13-digit CNIC (XXXXX-XXXXXXX-X).");
  }
  for (let i = 0; i < children.length; i += 1) {
    if (!isValidCnic(children[i])) {
      throw new Error(`Child #${i + 1} CNIC must be a valid 13-digit CNIC (XXXXX-XXXXXXX-X).`);
    }
  }

  const labeledEntries = [
    ...(father ? [{ label: "Father's CNIC", cnic: father }] : []),
    ...(mother ? [{ label: "Mother's CNIC", cnic: mother }] : []),
    ...(spouse ? [{ label: "Spouse's CNIC", cnic: spouse }] : []),
    ...children.map((cnic, idx) => ({ label: `Child #${idx + 1} CNIC`, cnic })),
  ];

  // Prevent user from entering their own CNIC in any family field
  const selfMatch = labeledEntries.find((item) => item.cnic === self);
  if (selfMatch) {
    throw new Error(`You cannot enter your own CNIC in ${selfMatch.label}.`);
  }

  // Prevent entering the same CNIC twice across different family fields
  const seen = new Map();
  for (const item of labeledEntries) {
    if (seen.has(item.cnic)) {
      throw new Error(
        `Duplicate CNIC detected: ${item.label} cannot be the same as ${seen.get(item.cnic)}.`
      );
    }
    seen.set(item.cnic, item.label);
  }

  return {
    fatherCnic: father,
    motherCnic: mother,
    spouseCnic: spouse,
    childrenCnics: children,
  };
}

/**
 * Validates mandatory documentary proof and Mosque Imam / Nikah Khawan guarantor details
 * when a parent's CNIC is unavailable or deceased.
 */
export function validateNgoGuarantorProof({ ownCnic, family, guarantor }) {
  const self = cleanCnic(ownCnic);
  const unavailableParent = guarantor?.unavailableParent;
  if (!['father', 'mother', 'both'].includes(unavailableParent)) {
    throw new Error('Please select whether Father, Mother, or Both parents are deceased/unavailable.');
  }

  if (!guarantor?.officialDocument?.dataUrl) {
    throw new Error('Official Documentary Proof (Death Certificate, Burial Slip, or B-Form/FRC) is mandatory.');
  }

  const imamName = (guarantor?.imamName || '').trim();
  if (imamName.length < 3) {
    throw new Error('Registered Imam / Nikah Khawan full name is required.');
  }

  const imamCnic = cleanCnic(guarantor?.imamCnic);
  if (!isValidCnic(imamCnic)) {
    throw new Error("Imam's CNIC must be a valid 13-digit CNIC (XXXXX-XXXXXXX-X).");
  }
  if (imamCnic === self) {
    throw new Error("Imam's CNIC cannot match the applicant's own CNIC.");
  }

  const immediateFamilyCnics = [
    family.fatherCnic,
    family.motherCnic,
    family.spouseCnic,
    ...(family.childrenCnics || []),
  ].filter(Boolean);
  if (immediateFamilyCnics.includes(imamCnic)) {
    throw new Error("Imam / Nikah Khawan guarantor cannot share a CNIC with your immediate family.");
  }

  const mosqueRegNumber = (guarantor?.mosqueRegNumber || '').trim();
  if (!mosqueRegNumber) {
    throw new Error('Nikah Khawan / Mosque Registration Number is required.');
  }

  const mosqueAddress = (guarantor?.mosqueAddress || '').trim();
  if (mosqueAddress.length < 5) {
    throw new Error('Mosque Name & Address is required for physical verification.');
  }

  const imamPhone = (guarantor?.imamPhone || '').trim();
  if (!isValidPkPhone(imamPhone)) {
    throw new Error("Imam's active phone number must be a valid Pakistani mobile (03XX-XXXXXXX).");
  }

  if (!guarantor?.signedLetter?.dataUrl) {
    throw new Error('Signed & Stamped Imam Verification Letter upload is mandatory.');
  }

  return {
    unavailableParent,
    officialDocument: guarantor.officialDocument,
    imamName,
    imamCnic,
    mosqueRegNumber,
    mosqueAddress,
    imamPhone,
    signedLetter: guarantor.signedLetter,
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
    reviewDecision: 'PENDING',
    reviewNotes: '',
  };
}

/**
 * Returns direct ascendants (Usool), descendants (Furoo), and spouse (Azwaj).
 * Siblings, uncles, aunts, and cousins are intentionally excluded per Shariah rules.
 */
export function getImmediateFamilyList(user) {
  if (!user) return [];
  const family = user.family;
  if (family) {
    return [
      family.fatherCnic ? { relation: 'Father', cnic: cleanCnic(family.fatherCnic) } : null,
      family.motherCnic ? { relation: 'Mother', cnic: cleanCnic(family.motherCnic) } : null,
      family.spouseCnic ? { relation: 'Spouse', cnic: cleanCnic(family.spouseCnic) } : null,
      ...(family.childrenCnics || []).map((c) => ({ relation: 'Child', cnic: cleanCnic(c) })),
    ].filter(Boolean);
  }

  // Backward compatibility if an older user record used comma-separated relatives
  return (user.relatives || '')
    .split(',')
    .map((c) => cleanCnic(c))
    .filter(Boolean)
    .map((cnic) => ({ relation: 'Immediate Relative', cnic }));
}

/**
 * Bidirectional Usool, Furoo & Azwaj Shariah check:
 * - Blocks if Recipient's CNIC is in Donor's Father/Mother/Spouse/Children list.
 * - Blocks if Donor's CNIC is in Recipient's Father/Mother/Spouse/Children list.
 * - Does NOT block siblings (even if they share parents' CNICs).
 */
export function checkBidirectionalZakatBlock(donor, recipient) {
  if (!donor || !recipient) return { blocked: false, reason: '' };

  const donorCnic = cleanCnic(donor.cnic);
  const recipientCnic = cleanCnic(recipient.cnic);

  const donorFamily = getImmediateFamilyList(donor);
  const recipientInDonorFamily = donorFamily.find((f) => f.cnic === recipientCnic);
  if (recipientInDonorFamily) {
    return {
      blocked: true,
      reason: `Shariah Block (Usool/Furoo/Azwaj): Recipient matches Donor's ${recipientInDonorFamily.relation}. Zakat cannot be given to parents, children, or spouse.`,
    };
  }

  const recipientFamily = getImmediateFamilyList(recipient);
  const donorInRecipientFamily = recipientFamily.find((f) => f.cnic === donorCnic);
  if (donorInRecipientFamily) {
    return {
      blocked: true,
      reason: `Shariah Block (Usool/Furoo/Azwaj): Donor matches Recipient's ${donorInRecipientFamily.relation}. Zakat cannot be received from parents, children, or spouse.`,
    };
  }

  return { blocked: false, reason: '' };
}

/**
 * Hidden Family Wealth Check:
 * Cross-references a receiver's Father, Mother, and Spouse CNICs against
 * existing Sahib-e-Nisab / Donor records to flag accounts for NGO admin review.
 */
export function checkHiddenFamilyWealth(user, allUsers = [], allEntries = []) {
  if (!user || user.role !== 'receiver') {
    return { flagged: false, matches: [], reason: '' };
  }

  const family = user.family || {};
  const guardiansAndSpouse = [
    family.fatherCnic ? { relation: 'Father', cnic: cleanCnic(family.fatherCnic) } : null,
    family.motherCnic ? { relation: 'Mother', cnic: cleanCnic(family.motherCnic) } : null,
    family.spouseCnic ? { relation: 'Spouse', cnic: cleanCnic(family.spouseCnic) } : null,
  ].filter(Boolean);

  // Build set of CNICs associated with Sahib-e-Nisab wealth or donor activity
  const sahibENisabCnics = new Set();
  for (const record of allUsers) {
    const recordCnic = cleanCnic(record.cnic);
    if (record.role === 'donor' || record.zakatEligibility?.eligible === false) {
      sahibENisabCnics.add(recordCnic);
    }
  }
  for (const entry of allEntries) {
    if (entry.category === 'zakat' && entry.type === 'donor') {
      sahibENisabCnics.add(cleanCnic(entry.by));
    }
  }

  const matches = guardiansAndSpouse.filter((member) => sahibENisabCnics.has(member.cnic));
  if (matches.length === 0) {
    return { flagged: false, matches: [], reason: '' };
  }

  const relationsText = matches.map((m) => m.relation).join(', ');
  return {
    flagged: true,
    matches,
    reason: `Flagged for manual NGO admin review: immediate family member (${relationsText}) is registered as a Sahib-e-Nisab donor.`,
  };
}

/**
 * Automatic Shariah Zakat screening for Medical Aid requests:
 * Reuses non-Syed lineage, below-Nisab eligibility, NGO verification status,
 * and checkHiddenFamilyWealth() without duplicating Zakat rules in UI components.
 */
export function evaluateMedicalZakatEligibility(user, allUsers = [], allEntries = []) {
  if (!user || user.role !== 'receiver') {
    return { eligible: false, reason: 'General Medical Aid (Non-recipient account)' };
  }
  if (user.isSyed) {
    return { eligible: false, reason: 'Syed / Hashmi lineage — General Medical Aid / Sadaqah only' };
  }
  if (user.accountStatus === 'PENDING_NGO_VERIFICATION' || user.accountStatus === 'REJECTED_NGO_VERIFICATION') {
    return { eligible: false, reason: `Account ${user.accountStatus} — General Medical Aid only until NGO approval` };
  }
  const wealthCheck = checkHiddenFamilyWealth(user, allUsers, allEntries);
  if (user.reviewFlag?.flagged || wealthCheck.flagged) {
    return { eligible: false, reason: user.reviewFlag?.reason || wealthCheck.reason };
  }
  if (!user.zakatEligibility?.eligible) {
    return { eligible: false, reason: 'Nisab eligibility not verified below Nisab — General Medical Aid only' };
  }
  return {
    eligible: true,
    reason: 'Verified Non-Syed & Below Nisab — 100% Zakat Eligible',
  };
}

