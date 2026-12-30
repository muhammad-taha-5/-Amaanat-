import { createContext, useContext, useEffect, useState } from 'react';
import {
  load,
  save,
  cleanCnic,
  isValidCnic,
  isValidPaymentAccount,
  hashText,
  seedFinancialDemoData,
  seedBloodDemoData,
  seedRationDemoData,
  seedClothesDemoData,
  seedMedicalDemoData,
  ensureSeededUserPasswords,
} from '../utils/storage';
import {
  validateAndNormalizeFamily,
  validateNgoGuarantorProof,
  checkHiddenFamilyWealth,
} from '../utils/zakatRules.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => load('session', null));

  // Seed demo records and ensure all pre-seeded accounts have working login passwords
  useEffect(() => {
    seedFinancialDemoData();
    seedBloodDemoData();
    seedRationDemoData();
    seedClothesDemoData();
    seedMedicalDemoData();
    ensureSeededUserPasswords();
  }, []);

  const startSession = ({ password, ...safeUser }) => {
    save('session', safeUser);
    setUser(safeUser);
  };

  const validateSignup = (data) => {
    if (data.role === 'admin') {
      throw new Error('Admin accounts cannot be created via public sign-up.');
    }
    const users = load('users');
    const email = data.email.trim().toLowerCase();
    const cnic = cleanCnic(data.cnic);
    const phoneDigits = String(data.phone || '').replace(/\D/g, '');

    if (!isValidCnic(cnic)) {
      throw new Error('Please enter a valid 13-digit CNIC (e.g. 12345-1234567-1).');
    }
    // Strict 1-to-1 primary identifier: one CNIC = one account
    if (users.some((u) => u.cnic === cnic)) {
      throw new Error('This CNIC is already registered. One CNIC can only have one account.');
    }
    if (users.some((u) => u.email === email)) {
      throw new Error('This email is already linked to another CNIC. Please log in instead.');
    }
    if (phoneDigits && users.some((u) => String(u.phone || '').replace(/\D/g, '') === phoneDigits)) {
      throw new Error('This phone number is already linked to another CNIC.');
    }

    const requiresCnicPhotos = data.role === 'receiver' || data.role === 'volunteer';
    if (requiresCnicPhotos && (!data.cnicFront?.dataUrl || !data.cnicBack?.dataUrl)) {
      throw new Error('CNIC Front and Back uploads are mandatory for Recipient and Volunteer roles.');
    }
    if (!data.acceptedTerms) {
      throw new Error('You must agree to the Shariah & Legal Terms declaration.');
    }
    if (data.role === 'receiver' && !data.isSyed && !data.nonSyedConfirmed) {
      throw new Error('Non-Syed Recipients must confirm the Zakat Nisab criteria declaration.');
    }

    let paymentDetails = null;
    if (data.role === 'receiver') {
      const method = data.paymentMethod || 'jazzcash';
      const rawAccount = (data.accountNumber || '').trim();
      if (!isValidPaymentAccount(method, rawAccount)) {
        throw new Error(
          method === 'bank'
            ? 'Please enter a valid 24-character Pakistani Bank IBAN (e.g. PK36SCBL0000001123456702).'
            : `Please enter a valid ${method === 'jazzcash' ? 'JazzCash' : 'EasyPaisa'} mobile number (03XX-XXXXXXX).`
        );
      }
      paymentDetails = {
        paymentMethod: method,
        accountNumber: method === 'bank' ? rawAccount.replace(/\s+/g, '').toUpperCase() : rawAccount,
      };
    }

    const parentFallbackEnabled = Boolean(data.parentFallbackEnabled);
    const family = validateAndNormalizeFamily({
      ownCnic: cnic,
      fatherCnic: data.fatherCnic,
      motherCnic: data.motherCnic,
      spouseCnic: data.spouseCnic,
      childrenCnics: data.childrenCnics || [],
      parentFallback: {
        enabled: parentFallbackEnabled,
        unavailableParent: data.guarantor?.unavailableParent || 'father',
      },
    });

    const ngoVerification = parentFallbackEnabled
      ? validateNgoGuarantorProof({ ownCnic: cnic, family, guarantor: data.guarantor })
      : null;

    return { email, cnic, family, parentFallbackEnabled, ngoVerification, paymentDetails };
  };

  const signup = async (data) => {
    const users = load('users');
    const entries = load('entries');
    const {
      email,
      cnic,
      family,
      parentFallbackEnabled,
      ngoVerification,
      paymentDetails,
    } = validateSignup(data);

    const candidateUser = {
      name: data.name.trim(),
      email,
      cnic,
      phone: (data.phone || '').trim(),
      city: (data.city || '').trim(),
      role: data.role,
      isSyed: data.role === 'receiver' ? Boolean(data.isSyed) : false,
      paymentDetails,
      cnicDocs: {
        front: data.cnicFront || null,
        back: data.cnicBack || null,
      },
      family,
      accountStatus: parentFallbackEnabled ? 'PENDING_NGO_VERIFICATION' : 'VERIFIED',
      ngoVerification,
      zakatEligibility: null,
      shariahDeclared:
        data.role === 'receiver' && !data.isSyed ? Boolean(data.nonSyedConfirmed) : false,
      otpVerified: true,
      completedDeliveries: 0,
      trustScore: 100,
      ratingSum: 0,
      ratingCount: 0,
      averageRating: 0,
    };

    // Flag receiver accounts if Father, Mother, or Spouse is a Sahib-e-Nisab donor
    const wealthCheck = checkHiddenFamilyWealth(candidateUser, users, entries);
    const newUser = {
      ...candidateUser,
      reviewFlag: wealthCheck.flagged
        ? { flagged: true, reason: wealthCheck.reason, flaggedAt: new Date().toISOString() }
        : { flagged: false, reason: '' },
      password: await hashText(data.password),
    };

    save('users', [...users, newUser]);
    startSession(newUser);
  };

  // Supports Email OR 13-Digit CNIC + Password
  const login = async (identifierInput, password) => {
    const raw = identifierInput.trim();
    const users = load('users');
    let found = null;

    if (raw.includes('@')) {
      found = users.find((u) => u.email === raw.toLowerCase());
    } else {
      const cnic = cleanCnic(raw);
      if (!isValidCnic(cnic)) {
        throw new Error('Please enter a valid email address or 13-digit CNIC.');
      }
      found = users.find((u) => u.cnic === cnic);
    }

    const hash = await hashText(password);
    if (!found || found.password !== hash) {
      throw new Error('Email/CNIC or password is incorrect.');
    }
    if (found.suspended) {
      throw new Error(
        found.suspensionReason || 'Your account has been suspended by NGO Admin following a dispute review.'
      );
    }
    startSession(found);
  };

  // Persist non-auth profile updates (e.g. Zakat eligibility result) to users + session
  const updateUser = (updates) => {
    if (!user) return;
    const users = load('users').map((u) =>
      u.cnic === user.cnic ? { ...u, ...updates } : u
    );
    save('users', users);
    const updatedSession = { ...user, ...updates };
    save('session', updatedSession);
    setUser(updatedSession);
  };

  // NGO Admin queue action: approve or reject a pending manual verification
  const reviewNgoVerification = (targetCnic, decision, reviewNotes = '') => {
    const cleanTarget = cleanCnic(targetCnic);
    const nextStatus = decision === 'APPROVED' ? 'VERIFIED' : 'REJECTED_NGO_VERIFICATION';
    const reviewedAt = new Date().toISOString();

    let updatedTarget = null;
    const updatedUsers = load('users').map((u) => {
      if (u.cnic !== cleanTarget) return u;
      updatedTarget = {
        ...u,
        accountStatus: nextStatus,
        ngoVerification: u.ngoVerification
          ? {
              ...u.ngoVerification,
              reviewDecision: decision,
              reviewedAt,
              reviewNotes,
            }
          : null,
      };
      return updatedTarget;
    });

    save('users', updatedUsers);
    if (user && user.cnic === cleanTarget && updatedTarget) {
      startSession(updatedTarget);
    }
  };

  // Validate email change against current password (if using password) and 1-to-1 CNIC uniqueness
  const validateEmailUpdate = async ({ newEmail, currentPassword, usePhoneOtp }) => {
    if (!user) throw new Error('You must be logged in.');
    const nextEmail = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      throw new Error('Please enter a valid new email address.');
    }
    if (nextEmail === user.email) {
      throw new Error('New email must be different from your current email.');
    }

    const users = load('users');
    if (users.some((u) => u.email === nextEmail && u.cnic !== user.cnic)) {
      throw new Error('This email is already linked to another CNIC account.');
    }

    if (!usePhoneOtp) {
      const record = users.find((u) => u.cnic === user.cnic);
      const hash = await hashText(currentPassword || '');
      if (!record || record.password !== hash) {
        throw new Error('Current password is incorrect.');
      }
    }
    return nextEmail;
  };

  const commitEmailUpdate = (newEmail) => {
    if (!user) return;
    const nextEmail = newEmail.trim().toLowerCase();
    updateUser({ email: nextEmail, emailUpdatedAt: new Date().toISOString() });
  };

  // Update Volunteer delivery stats/flags in localStorage and sync active React session immediately
  const updateVolunteerStats = (volunteerCnic, changes) => {
    const cleanTarget = cleanCnic(volunteerCnic);
    let updatedVolunteer = null;

    const updatedUsers = load('users').map((u) => {
      if (u.cnic !== cleanTarget) return u;
      const patch = typeof changes === 'function' ? changes(u) : changes;
      updatedVolunteer = { ...u, ...patch };
      return updatedVolunteer;
    });

    save('users', updatedUsers);
    if (user && user.cnic === cleanTarget && updatedVolunteer) {
      startSession(updatedVolunteer);
    }
  };

  const logout = () => {
    localStorage.removeItem('session');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        validateSignup,
        signup,
        login,
        logout,
        updateUser,
        reviewNgoVerification,
        validateEmailUpdate,
        commitEmailUpdate,
        updateVolunteerStats,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
