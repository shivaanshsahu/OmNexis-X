import type { VerifiedWardDataset, WardEntry } from './types';

function kmcBoroughWards(): WardEntry[] {
  const boroughs: Array<{ borough: string; wards: number[] }> = [
    { borough: 'Borough I', wards: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
    { borough: 'Borough II', wards: [10, 11, 12, 15, 16, 17, 18, 19, 20] },
    { borough: 'Borough III', wards: [13, 14, 29, 30, 31, 32, 33, 34, 35] },
    { borough: 'Borough IV', wards: [21, 22, 23, 24, 25, 26, 27, 28, 38, 39] },
    { borough: 'Borough V', wards: [36, 37, 40, 41, 42, 43, 44, 45, 48, 49, 50] },
    { borough: 'Borough VI', wards: [46, 47, 51, 52, 53, 54, 55, 60, 61, 62] },
    { borough: 'Borough VII', wards: [56, 57, 58, 59, 63, 64, 65, 66, 67] },
    { borough: 'Borough VIII', wards: [68, 69, 70, 72, 83, 84, 85, 86, 87, 88, 90] },
    { borough: 'Borough IX', wards: [71, 73, 74, 75, 76, 77, 78, 79, 80, 82] },
    { borough: 'Borough X', wards: [81, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100] },
    { borough: 'Borough XI', wards: [103, 104, 110, 111, 112, 113, 114] },
    { borough: 'Borough XII', wards: [101, 102, 105, 106, 107, 108, 109] },
    { borough: 'Borough XIII', wards: [115, 116, 117, 118, 119, 120, 122] },
    { borough: 'Borough XIV', wards: [121, 127, 128, 129, 130, 131, 132] },
    { borough: 'Borough XV', wards: [133, 134, 135, 136, 137, 138, 139, 140, 141] },
    { borough: 'Borough XVI', wards: [123, 124, 125, 126, 142, 143, 144] },
  ];
  const entries: WardEntry[] = [];
  for (const b of boroughs) {
    for (const w of b.wards) {
      entries.push({
        number: String(w),
        name: `Ward ${w} (${b.borough})`,
        note: b.borough,
      });
    }
  }
  return entries.sort((a, b) => Number(a.number) - Number(b.number));
}

/**
 * Strictly official, source-verified municipal ward/zone datasets only.
 * Any municipal authority NOT present in this map must display WARD_UNAVAILABLE_MESSAGE.
 * Never add fabricated or randomly generated ward numbers or names here.
 */
export const VERIFIED_WARD_DATASETS: Record<string, VerifiedWardDataset> = {
  'mh-mumbai-bmc': {
    authorityId: 'mh-mumbai-bmc',
    authorityName: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    unitLabel: 'Ward',
    sourceName: 'Official MCGM Portal',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerified: '2026-12',
    wards: [
      { number: 'A', name: 'Ward A', note: 'Colaba, Fort, Churchgate, Nariman Point, Cuffe Parade' },
      { number: 'B', name: 'Ward B', note: 'Dongri, Umerkhadi, Masjid Bunder, Mandvi' },
      { number: 'C', name: 'Ward C', note: 'Kalbadevi, Marine Lines East, Pydhonie, Thakurdwar' },
      { number: 'D', name: 'Ward D', note: 'Malabar Hill, Tardeo, Grant Road, Girgaon, Breach Candy' },
      { number: 'E', name: 'Ward E', note: 'Byculla, Mazgaon, Nagpada, Agripada, Reay Road' },
      { number: 'F/N', name: 'Ward F North', note: 'Matunga East, Sion, Wadala, Antop Hill' },
      { number: 'F/S', name: 'Ward F South', note: 'Parel, Sewri, Lalbaug, Naigaon' },
      { number: 'G/N', name: 'Ward G North', note: 'Dharavi, Dadar, Mahim, Matunga West' },
      { number: 'G/S', name: 'Ward G South', note: 'Worli, Prabhadevi, Lower Parel, Mahalaxmi' },
      { number: 'H/E', name: 'Ward H East', note: 'Bandra East, Santacruz East, Khar East, Kalina, BKC' },
      { number: 'H/W', name: 'Ward H West', note: 'Bandra West, Khar West, Santacruz West' },
      { number: 'K/E', name: 'Ward K East', note: 'Andheri East, Jogeshwari East, Vile Parle East, Marol' },
      { number: 'K/W', name: 'Ward K West', note: 'Andheri West, Juhu, Versova, Vile Parle West' },
      { number: 'L', name: 'Ward L', note: 'Kurla, Sakinaka, Chandivali, Chunabhatti' },
      { number: 'M/E', name: 'Ward M East', note: 'Govandi, Deonar, Mankhurd, Shivaji Nagar' },
      { number: 'M/W', name: 'Ward M West', note: 'Chembur, Sindhi Society, Trombay' },
      { number: 'N', name: 'Ward N', note: 'Ghatkopar, Vidyavihar' },
      { number: 'P/N', name: 'Ward P North', note: 'Malad, Marve, Aksa' },
      { number: 'P/S', name: 'Ward P South', note: 'Goregaon, Ram Mandir' },
      { number: 'R/C', name: 'Ward R Central', note: 'Borivali, Gorai' },
      { number: 'R/N', name: 'Ward R North', note: 'Dahisar' },
      { number: 'R/S', name: 'Ward R South', note: 'Kandivali, Charkop' },
      { number: 'S', name: 'Ward S', note: 'Bhandup, Kanjurmarg, Powai, Vikhroli' },
      { number: 'T', name: 'Ward T', note: 'Mulund, Nahur' },
    ],
  },

  'mh-pune-pmc': {
    authorityId: 'mh-pune-pmc',
    authorityName: 'Pune Municipal Corporation (PMC)',
    unitLabel: 'Regional Ward Office',
    sourceName: 'Official PMC Portal',
    sourceUrl: 'https://www.pmc.gov.in/',
    lastVerified: '2026-12',
    wards: [
      { number: '1', name: 'Yerwada – Kalas – Dhanori Ward Office' },
      { number: '2', name: 'Nagar Road – Wagholi Ward Office' },
      { number: '3', name: 'Dhole Patil Road Ward Office' },
      { number: '4', name: 'Shivajinagar – Ghole Road Ward Office' },
      { number: '5', name: 'Aundh – Baner Ward Office' },
      { number: '6', name: 'Kothrud – Bavdhan Ward Office' },
      { number: '7', name: 'Dhankawadi – Sahakarnagar Ward Office' },
      { number: '8', name: 'Warje – Karvenagar Ward Office' },
      { number: '9', name: 'Sinhgad Road Ward Office' },
      { number: '10', name: 'Hadapsar – Mundhwa Ward Office' },
      { number: '11', name: 'Wanwadi – Ramtekdi Ward Office' },
      { number: '12', name: 'Kondhwa – Yewalewadi Ward Office' },
      { number: '13', name: 'Bibwewadi Ward Office' },
      { number: '14', name: 'Bhavani Peth Ward Office' },
      { number: '15', name: 'Kasba – Vishrambaugwada Ward Office' },
    ],
  },

  'mh-nagpur-nmc': {
    authorityId: 'mh-nagpur-nmc',
    authorityName: 'Nagpur Municipal Corporation (NMC)',
    unitLabel: 'Administrative Zone',
    sourceName: 'Official NMC Portal',
    sourceUrl: 'https://www.nmcnagpur.gov.in/',
    lastVerified: '2026-12',
    wards: [
      { number: '1', name: 'Laxmi Nagar Zone' },
      { number: '2', name: 'Dharampeth Zone' },
      { number: '3', name: 'Hanuman Nagar Zone' },
      { number: '4', name: 'Dhantoli Zone' },
      { number: '5', name: 'Nehru Nagar Zone' },
      { number: '6', name: 'Gandhibagh Zone' },
      { number: '7', name: 'Satranjipura Zone' },
      { number: '8', name: 'Lakadganj Zone' },
      { number: '9', name: 'Ashi Nagar Zone' },
      { number: '10', name: 'Mangalwari Zone' },
    ],
  },

  'dl-delhi-mcd': {
    authorityId: 'dl-delhi-mcd',
    authorityName: 'Municipal Corporation of Delhi (MCD)',
    unitLabel: 'Administrative Zone',
    sourceName: 'Official MCD Portal',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerified: '2026-12',
    wards: [
      { number: '1', name: 'Central Zone' },
      { number: '2', name: 'City-SP Zone', note: 'City-Sadar Paharganj Zone' },
      { number: '3', name: 'Civil Lines Zone' },
      { number: '4', name: 'Karol Bagh Zone' },
      { number: '5', name: 'Keshav Puram Zone' },
      { number: '6', name: 'Najafgarh Zone' },
      { number: '7', name: 'Narela Zone' },
      { number: '8', name: 'North Shahdara Zone' },
      { number: '9', name: 'Rohini Zone' },
      { number: '10', name: 'South Shahdara Zone' },
      { number: '11', name: 'South Zone' },
      { number: '12', name: 'West Zone' },
    ],
  },

  'tn-chennai-gcc': {
    authorityId: 'tn-chennai-gcc',
    authorityName: 'Greater Chennai Corporation (GCC)',
    unitLabel: 'Administrative Zone',
    sourceName: 'Official GCC Portal',
    sourceUrl: 'https://chennaicorporation.gov.in/',
    lastVerified: '2026-12',
    wards: [
      { number: '01', name: 'Thiruvotriyur' },
      { number: '02', name: 'Manali' },
      { number: '03', name: 'Madhavaram' },
      { number: '04', name: 'Tondiarpet' },
      { number: '05', name: 'Royapuram' },
      { number: '06', name: 'Thiru-Vi-Ka Nagar' },
      { number: '07', name: 'Ambattur' },
      { number: '08', name: 'Anna Nagar' },
      { number: '09', name: 'Teynampet' },
      { number: '10', name: 'Kodambakkam' },
      { number: '11', name: 'Valasaravakkam' },
      { number: '12', name: 'Alandur' },
      { number: '13', name: 'Adyar' },
      { number: '14', name: 'Perungudi' },
      { number: '15', name: 'Sholinganallur' },
    ],
  },

  'ka-bengaluru-bbmp': {
    authorityId: 'ka-bengaluru-bbmp',
    authorityName: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    unitLabel: 'Administrative Zone',
    sourceName: 'Official BBMP Portal',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerified: '2026-12',
    wards: [
      { number: '1', name: 'East Zone' },
      { number: '2', name: 'West Zone' },
      { number: '3', name: 'South Zone' },
      { number: '4', name: 'Bommanahalli Zone' },
      { number: '5', name: 'Dasarahalli Zone' },
      { number: '6', name: 'Mahadevapura Zone' },
      { number: '7', name: 'Rajarajeshwari Nagar Zone' },
      { number: '8', name: 'Yelahanka Zone' },
    ],
  },

  'gj-surat-smc': {
    authorityId: 'gj-surat-smc',
    authorityName: 'Surat Municipal Corporation (SMC)',
    unitLabel: 'Administrative Zone',
    sourceName: 'Official SMC Portal',
    sourceUrl: 'https://www.suratmunicipal.gov.in/',
    lastVerified: '2026-12',
    wards: [
      { number: '1', name: 'Central Zone' },
      { number: '2', name: 'East Zone - A' },
      { number: '3', name: 'East Zone - B' },
      { number: '4', name: 'North Zone', note: 'Katargam' },
      { number: '5', name: 'South East Zone', note: 'Limbayat' },
      { number: '6', name: 'South Zone - A', note: 'Udhana' },
      { number: '7', name: 'South Zone - B', note: 'Kanakpur' },
      { number: '8', name: 'South West Zone', note: 'Athwa' },
      { number: '9', name: 'West Zone', note: 'Rander' },
    ],
  },

  'wb-kolkata-kmc': {
    authorityId: 'wb-kolkata-kmc',
    authorityName: 'Kolkata Municipal Corporation (KMC)',
    unitLabel: 'Ward (Borough)',
    sourceName: 'Official KMC Portal',
    sourceUrl: 'https://www.kmcgov.in/',
    lastVerified: '2026-12',
    wards: kmcBoroughWards(),
  },
};
