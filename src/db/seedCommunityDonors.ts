import { count, eq } from 'drizzle-orm';
import type { BloodSearchDatabase } from './index.ts';
import { hashIdentifier } from './repositories/bloodSearchRepo.ts';
import { auditLogs, donorProfiles, privateContacts, userConsents, users } from './schema.ts';

export interface CommunityDonorSeedEntry {
  uid: string;
  displayName: string;
  bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
  age: number;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  weightKg: number;
  district: string;
  upazila: string;
  area: string;
  latitude: number;
  longitude: number;
  phoneE164: string;
  facebookProfileUrl: string;
  totalDonations: number;
  rating: number;
  bio: string;
  lastDonationDaysAgo: number;
}

export const COMMUNITY_DONOR_SEEDS: readonly CommunityDonorSeedEntry[] = [
  {
    uid: 'usr_comm_shivlu_01',
    displayName: 'Abdul Azim Shivlu',
    bloodGroup: 'O+',
    age: 25,
    gender: 'MALE',
    weightKg: 68,
    district: 'Dhaka',
    upazila: 'Dhanmondi',
    area: 'Dhanmondi 27, Dhaka',
    latitude: 23.7516,
    longitude: 90.3748,
    phoneE164: '+8801329600653',
    facebookProfileUrl: 'https://www.facebook.com/abdul.azim.shivlu',
    totalDonations: 6,
    rating: 5.0,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · ধানমন্ডি ও ল্যাবএইড এলাকা',
    lastDonationDaysAgo: 120,
  },
  {
    uid: 'usr_comm_rimon_02',
    displayName: 'Abdullah Al Rimon',
    bloodGroup: 'A+',
    age: 27,
    gender: 'MALE',
    weightKg: 71,
    district: 'Dhaka',
    upazila: 'Mirpur',
    area: 'Mirpur 10, Dhaka',
    latitude: 23.8069,
    longitude: 90.3687,
    phoneE164: '+8801556354044',
    facebookProfileUrl: 'https://www.facebook.com/abdullah.al.rimon',
    totalDonations: 4,
    rating: 4.9,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · মিরপুর ১০ ও ন্যাশনাল হার্ট ফাউন্ডেশন',
    lastDonationDaysAgo: 105,
  },
  {
    uid: 'usr_comm_abid_03',
    displayName: 'ABID',
    bloodGroup: 'B+',
    age: 23,
    gender: 'MALE',
    weightKg: 64,
    district: 'Dhaka',
    upazila: 'Uttara',
    area: 'Uttara Sector 7, Dhaka',
    latitude: 23.8682,
    longitude: 90.3987,
    phoneE164: '+8801815001033',
    facebookProfileUrl: 'https://www.facebook.com/abid.hasan.bd',
    totalDonations: 3,
    rating: 4.9,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · উত্তরা ও কুয়েত মৈত্রী হাসপাতাল',
    lastDonationDaysAgo: 112,
  },
  {
    uid: 'usr_comm_ahnaf_04',
    displayName: 'Ahnaf Labib',
    bloodGroup: 'AB+',
    age: 24,
    gender: 'MALE',
    weightKg: 66,
    district: 'Dhaka',
    upazila: 'Gulshan / Banani',
    area: 'Niketon, Gulshan 1, Dhaka',
    latitude: 23.7785,
    longitude: 90.4122,
    phoneE164: '+8801783090277',
    facebookProfileUrl: 'https://www.facebook.com/ahnaf.labib',
    totalDonations: 5,
    rating: 5.0,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · গুলশান ও নিকেতন',
    lastDonationDaysAgo: 135,
  },
  {
    uid: 'usr_comm_anik_05',
    displayName: 'Anik',
    bloodGroup: 'O-',
    age: 26,
    gender: 'MALE',
    weightKg: 69,
    district: 'Dhaka',
    upazila: 'Mohammadpur',
    area: 'Mohammadpur Town Hall, Dhaka',
    latitude: 23.7654,
    longitude: 90.3584,
    phoneE164: '+8801829816525',
    facebookProfileUrl: 'https://www.facebook.com/anik.rahman.bd',
    totalDonations: 8,
    rating: 5.0,
    bio: 'জরুরি O- নেগেটিভ রক্তদাতা · মোহাম্মদপুর ও সোহরাওয়ার্দী',
    lastDonationDaysAgo: 140,
  },
  {
    uid: 'usr_comm_sahaf_06',
    displayName: 'Sahaf',
    bloodGroup: 'A-',
    age: 25,
    gender: 'MALE',
    weightKg: 65,
    district: 'Dhaka',
    upazila: 'Shahbagh / BSMMU',
    area: 'Shahbagh & DMCH, Dhaka',
    latitude: 23.7389,
    longitude: 90.3958,
    phoneE164: '+8801712645890',
    facebookProfileUrl: 'https://www.facebook.com/NobelSahaf',
    totalDonations: 4,
    rating: 4.9,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · ঢাকা মেডিকেল ও পিজি হাসপাতাল',
    lastDonationDaysAgo: 100,
  },
  {
    uid: 'usr_comm_sayem_07',
    displayName: 'Sayem',
    bloodGroup: 'B-',
    age: 28,
    gender: 'MALE',
    weightKg: 72,
    district: 'Chattogram',
    upazila: 'Panchlaish',
    area: 'Panchlaish & CMCH, Chattogram',
    latitude: 22.3591,
    longitude: 91.8325,
    phoneE164: '+8801718429015',
    facebookProfileUrl: 'https://www.facebook.com/sayem4290',
    totalDonations: 7,
    rating: 5.0,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · চট্টগ্রাম মেডিকেল কলেজ (CMCH)',
    lastDonationDaysAgo: 118,
  },
  {
    uid: 'usr_comm_shameem_08',
    displayName: 'Shameem',
    bloodGroup: 'O+',
    age: 29,
    gender: 'MALE',
    weightKg: 74,
    district: 'Gazipur',
    upazila: 'Gazipur Sadar',
    area: 'Joydebpur, Gazipur Sadar',
    latitude: 23.9999,
    longitude: 90.4203,
    phoneE164: '+8801312552710',
    facebookProfileUrl: 'https://www.facebook.com/shameem.ahmed.bd',
    totalDonations: 5,
    rating: 4.9,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · গাজীপুর সদর ও শহীদ তাজউদ্দীন মেডিকেল',
    lastDonationDaysAgo: 110,
  },
  {
    uid: 'usr_comm_sourav_09',
    displayName: 'Sourav',
    bloodGroup: 'A+',
    age: 24,
    gender: 'MALE',
    weightKg: 67,
    district: 'Sylhet',
    upazila: 'Sylhet Sadar',
    area: 'Zindabazar, Sylhet',
    latitude: 24.8949,
    longitude: 91.8687,
    phoneE164: '+8801917005052',
    facebookProfileUrl: 'https://www.facebook.com/sourav.das.bd',
    totalDonations: 3,
    rating: 4.8,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · সিলেট এমএজি ওসমানী মেডিকেল এলাকা',
    lastDonationDaysAgo: 128,
  },
  {
    uid: 'usr_comm_riad_10',
    displayName: 'Riad',
    bloodGroup: 'B+',
    age: 26,
    gender: 'MALE',
    weightKg: 70,
    district: 'Narayanganj',
    upazila: 'Narayanganj Sadar',
    area: 'Chashara, Narayanganj',
    latitude: 23.6238,
    longitude: 90.5000,
    phoneE164: '+8801993092433',
    facebookProfileUrl: 'https://www.facebook.com/riad.islam.bd',
    totalDonations: 6,
    rating: 5.0,
    bio: 'স্বেচ্ছাসেবী রক্তদাতা · চাষাঢ়া, নারায়ণগঞ্জ',
    lastDonationDaysAgo: 125,
  },
];

function maskPhone(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.length < 7) return '***';
  return `${cleaned.slice(0, 6)}****${cleaned.slice(-2)}`;
}

export async function ensureCommunityDonorsSeeded(
  db: BloodSearchDatabase,
  options: { force?: boolean } = {}
): Promise<{ seededCount: number; skippedReason?: string }> {
  if (!options.force && process.env.BLOODSEARCH_SEED_COMMUNITY_DONORS === 'false') {
    return { seededCount: 0, skippedReason: 'DISABLED_BY_ENV' };
  }

  if (!options.force) {
    const [{ total }] = await db.select({ total: count() }).from(donorProfiles);
    if (Number(total) > 0) {
      return { seededCount: 0, skippedReason: 'DONORS_ALREADY_PRESENT' };
    }
    const [wipeLog] = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(eq(auditLogs.action, 'OWNER_DATABASE_WIPE_ZERO_SLATE'))
      .limit(1);
    if (wipeLog) {
      return { seededCount: 0, skippedReason: 'RESPECTING_OWNER_WIPE' };
    }
  }

  const now = new Date();
  let seededCount = 0;

  await db.transaction(async (tx) => {
    for (const entry of COMMUNITY_DONOR_SEEDS) {
      const smartId = `BS-${entry.district.slice(0, 3).toUpperCase()}-${hashIdentifier(entry.uid).slice(0, 8).toUpperCase()}`;
      const lastDon = new Date(now.getTime() - entry.lastDonationDaysAgo * 24 * 60 * 60 * 1000);
      const nextElig = new Date(lastDon.getTime() + 90 * 24 * 60 * 60 * 1000);
      const phoneHint = maskPhone(entry.phoneE164);

      await tx
        .insert(users)
        .values({
          uid: entry.uid,
          email: null,
          emailVerified: true,
          displayName: entry.displayName,
          bloodGroup: entry.bloodGroup,
          district: entry.district,
          area: entry.area,
          phoneHint,
          preferredLanguage: 'bn',
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            displayName: entry.displayName,
            bloodGroup: entry.bloodGroup,
            district: entry.district,
            area: entry.area,
            phoneHint,
            updatedAt: now,
          },
        });

      await tx
        .insert(donorProfiles)
        .values({
          userUid: entry.uid,
          donorSmartId: smartId,
          publicName: entry.displayName,
          bloodGroup: entry.bloodGroup,
          age: entry.age,
          gender: entry.gender,
          weightKg: entry.weightKg,
          district: entry.district,
          upazila: entry.upazila,
          area: entry.area,
          latitude: entry.latitude,
          longitude: entry.longitude,
          availabilityStatus: 'AVAILABLE',
          isAvailable: true,
          lastDonationDate: lastDon,
          nextEligibleDate: nextElig,
          totalDonations: entry.totalDonations,
          isVerified: true,
          medicalDeclarationAccepted: true,
          shareDirectContact: true,
          contactPreference: 'CALL_ALLOWED',
          maskedPhoneHint: phoneHint,
          hasWhatsapp: true,
          hasFacebook: true,
          rating: entry.rating,
          responseRatePercent: 98,
          avgResponseMinutes: 8,
          bio: entry.bio,
          lastAvailabilityConfirmedAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: donorProfiles.userUid,
          set: {
            publicName: entry.displayName,
            bloodGroup: entry.bloodGroup,
            age: entry.age,
            gender: entry.gender,
            weightKg: entry.weightKg,
            district: entry.district,
            upazila: entry.upazila,
            area: entry.area,
            latitude: entry.latitude,
            longitude: entry.longitude,
            availabilityStatus: 'AVAILABLE',
            isAvailable: true,
            lastDonationDate: lastDon,
            nextEligibleDate: nextElig,
            totalDonations: entry.totalDonations,
            isVerified: true,
            medicalDeclarationAccepted: true,
            shareDirectContact: true,
            contactPreference: 'CALL_ALLOWED',
            maskedPhoneHint: phoneHint,
            hasWhatsapp: true,
            hasFacebook: true,
            rating: entry.rating,
            bio: entry.bio,
            lastAvailabilityConfirmedAt: now,
            updatedAt: now,
          },
        });

      await tx
        .insert(privateContacts)
        .values({
          userUid: entry.uid,
          phoneE164: entry.phoneE164,
          whatsappNumber: entry.phoneE164,
          facebookProfileUrl: entry.facebookProfileUrl,
          contactVisibility: 'PUBLIC_OPT_IN',
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: privateContacts.userUid,
          set: {
            phoneE164: entry.phoneE164,
            whatsappNumber: entry.phoneE164,
            facebookProfileUrl: entry.facebookProfileUrl,
            contactVisibility: 'PUBLIC_OPT_IN',
            updatedAt: now,
          },
        });

      const [existingConsent] = await tx
        .select({ id: userConsents.id })
        .from(userConsents)
        .where(eq(userConsents.userUid, entry.uid))
        .limit(1);

      if (!existingConsent) {
        await tx.insert(userConsents).values({
          userUid: entry.uid,
          consentType: 'MEDICAL_ELIGIBILITY',
          status: 'GRANTED',
          policyVersion: '3.0.0',
          grantedAt: now,
          reason: 'shareDirect=true;visibility=PUBLIC_OPT_IN',
        });
      }

      seededCount += 1;
    }
  });

  return { seededCount };
}
