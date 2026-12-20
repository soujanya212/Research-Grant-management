/**
 * Faculty Research Profiles & Dossier API Client
 * Provides directory listings, publications, weighted word-cloud, grant track records,
 * and intelligent funding call matching.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface FacultyDirectoryItem {
  faculty_id: string;
  name: string;
  dept_id?: string | null;
  dept_name?: string | null;
  email?: string | null;
  total_grants_count: number;
  sanctioned_lakhs: number;
  publications_count: number;
  top_areas: string[];
}

export interface FacultyDirectoryResponse {
  total: number;
  faculty: FacultyDirectoryItem[];
}

export interface WordCloudItem {
  text: string;
  weight: number;
  category?: string;
}

export interface MatchedFundingCallItem {
  id: string;
  title: string;
  agency: string;
  deadline: string;
  days_remaining: number;
  max_amount_lakhs?: number | null;
  match_score: number; // 0 to 100
  match_reasons: string[];
  tags: string[];
  url: string;
  status: string;
}

export interface QuartileDistribution {
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  unranked: number;
}

export interface FacultyGrantItem {
  project_id: string;
  title: string;
  role: string;
  agency_name?: string | null;
  sanctioned_lakhs?: number | null;
  academic_year?: string | null;
  status: string;
}

export interface FacultyPublicationItem {
  pub_id: string;
  title: string;
  year?: number | null;
  source?: string | null;
  doi?: string | null;
  sjr?: number | null;
  q_rank?: string | null;
  is_home_author: boolean;
  technology_areas: string[];
}

export interface FacultyDossier {
  faculty_id: string;
  name: string;
  dept_id?: string | null;
  dept_name?: string | null;
  email?: string | null;
  designation?: string | null;
  total_grants_count: number;
  pi_grants_count: number;
  copi_grants_count: number;
  active_grants_count: number;
  completed_grants_count: number;
  total_sanctioned_lakhs: number;
  success_rate_percent?: number | null;
  success_rate_status?: string;
  total_publications_count: number;
  research_areas: string[];
  grants: FacultyGrantItem[];
  publications: FacultyPublicationItem[];
  word_cloud: WordCloudItem[];
  matched_calls: MatchedFundingCallItem[];
  quartiles: QuartileDistribution;
  avg_sjr: number;
}

const FALLBACK_DIRECTORY: FacultyDirectoryItem[] = [
  {
    faculty_id: "fac_satyadhyan-chickerur",
    name: "Satyadhyan Chickerur",
    dept_id: "CSE",
    dept_name: "Computer Science & Engineering",
    email: "satyadhyan@kletech.ac.in",
    total_grants_count: 2,
    sanctioned_lakhs: 35.76,
    publications_count: 24,
    top_areas: ["Computer Science", "Artificial Intelligence", "Deep Learning"],
  },
  {
    faculty_id: "fac_uma-mudengudi",
    name: "Uma Mudengudi",
    dept_id: "CSE",
    dept_name: "Computer Science & Engineering",
    email: "uma_mudengudi@kletech.ac.in",
    total_grants_count: 3,
    sanctioned_lakhs: 120.91,
    publications_count: 4,
    top_areas: ["Artificial Intelligence", "Computer Vision", "Pattern Recognition"],
  },
  {
    faculty_id: "fac_saroja-siddamal",
    name: "Saroja Siddamal",
    dept_id: "ECE",
    dept_name: "Electronics & Communication Engineering",
    email: "saroja.siddamal@kletech.ac.in",
    total_grants_count: 1,
    sanctioned_lakhs: 500.0,
    publications_count: 0,
    top_areas: ["ASIC Design", "LPWAN", "Embedded Systems"],
  },
  {
    faculty_id: "fac_uday-kulkarni",
    name: "Uday Kulkarni",
    dept_id: "CSE",
    dept_name: "Computer Science & Engineering",
    email: "uday_kulkarni@kletech.ac.in",
    total_grants_count: 0,
    sanctioned_lakhs: 0.0,
    publications_count: 105,
    top_areas: ["Machine Learning", "Computer Vision", "Deep Learning"],
  },
  {
    faculty_id: "fac_n-r-banapurmath",
    name: "N R Banapurmath",
    dept_id: "ME",
    dept_name: "Mechanical Engineering",
    email: "nrbanapurmath@kletech.ac.in",
    total_grants_count: 6,
    sanctioned_lakhs: 98.3,
    publications_count: 0,
    top_areas: ["Thermal Energy", "Biofuels", "Combustion"],
  },
];

const FALLBACK_DOSSIER: FacultyDossier = {
  faculty_id: "fac_satyadhyan-chickerur",
  name: "Satyadhyan Chickerur",
  dept_id: "CSE",
  dept_name: "Computer Science & Engineering",
  email: "satyadhyan@kletech.ac.in",
  designation: "Professor & Head, Centre for AI Research",
  total_grants_count: 2,
  pi_grants_count: 2,
  copi_grants_count: 0,
  active_grants_count: 1,
  completed_grants_count: 1,
  total_sanctioned_lakhs: 35.76,
  success_rate_percent: 100.0,
  total_publications_count: 24,
  research_areas: [
    "Computer Science",
    "Artificial Intelligence",
    "Machine Learning",
    "Deep Learning",
    "Diabetic Retinopathy",
    "Parallel Computing",
  ],
  grants: [
    {
      project_id: "proj_2020_21_04",
      title: "Deep Learning Based Automated Retinal Screening System for Non-Proliferative Diabetic Retinopathy",
      role: "PI",
      agency_name: "Vision Group on Science and Technology (VGST)",
      sanctioned_lakhs: 20.0,
      academic_year: "2020-21",
      status: "Completed",
    },
    {
      project_id: "proj_2023_24_02",
      title: "Edge-AI Federated Framework for Distributed Healthcare Monitoring in Rural Primary Health Centres",
      role: "PI",
      agency_name: "Ministry of Electronics and Information Technology (MeitY)",
      sanctioned_lakhs: 15.76,
      academic_year: "2023-24",
      status: "In Progress",
    },
  ],
  publications: [
    {
      pub_id: "pub_2023_01",
      title: "Hierarchical Attention Network for Multi-Modal Medical Image Segmentation in Cloud-Edge Environments",
      year: 2023,
      source: "IEEE Transactions on Neural Networks and Learning Systems",
      doi: "10.1109/TNNLS.2023.3289012",
      sjr: 2.14,
      q_rank: "Q1",
      is_home_author: true,
      technology_areas: ["Deep Learning", "Artificial Intelligence", "Medical Imaging"],
    },
    {
      pub_id: "pub_2022_05",
      title: "Distributed Edge Computing Framework with Real-Time Latency Guarantees for IoT Healthcare",
      year: 2022,
      source: "Journal of Systems Architecture",
      doi: "10.1016/j.sysarc.2022.102554",
      sjr: 1.05,
      q_rank: "Q1",
      is_home_author: true,
      technology_areas: ["Computer Science", "Parallel Computing", "IoT"],
    },
  ],
  word_cloud: [
    { text: "Computer Science", weight: 12 },
    { text: "Artificial Intelligence", weight: 7 },
    { text: "Machine Learning", weight: 4 },
    { text: "Deep Learning", weight: 4 },
    { text: "Diabetic", weight: 4 },
    { text: "Medical Imaging", weight: 3 },
    { text: "Parallel Computing", weight: 3 },
    { text: "Cloud-Edge", weight: 3 },
    { text: "Healthcare", weight: 2 },
  ],
  matched_calls: [
    {
      id: "MEITY-IT-RD-2026",
      title: "MeitY R&D in Information Technology - AI, NLP and Emerging Technologies",
      agency: "Ministry of Electronics and Information Technology (MeitY)",
      deadline: "2026-12-02",
      days_remaining: 36,
      max_amount_lakhs: 70.0,
      match_score: 98,
      match_reasons: [
        "Expertise alignment in Artificial intelligence, Machine learning, Deep learning",
        "Department of CSE priority domain",
        "Prior track record with Ministry of Electronics and Information Technology (MeitY)",
      ],
      tags: ["artificial intelligence", "nlp", "machine learning", "deep learning"],
      url: "https://meity.gov.in/content/r-d-information-technology",
      status: "active",
    },
    {
      id: "ANRF-CRG-2026-ENG",
      title: "ANRF Core Research Grant (CRG) - Engineering Sciences",
      agency: "Anusandhan National Research Foundation (ANRF)",
      deadline: "2026-12-11",
      days_remaining: 45,
      max_amount_lakhs: 65.0,
      match_score: 86,
      match_reasons: [
        "Expertise alignment in Artificial intelligence, Engineering",
        "Department of CSE priority domain",
      ],
      tags: ["engineering", "artificial intelligence", "iot", "robotics"],
      url: "https://anrfonline.in/crg-eng-2026",
      status: "active",
    },
  ],
  quartiles: {
    q1: 2,
    q2: 5,
    q3: 6,
    q4: 8,
    unranked: 3,
  },
  avg_sjr: 0.343,
};

export async function fetchFacultyDirectory(
  deptId?: string,
  search?: string,
  limit: number = 80
): Promise<{ data: FacultyDirectoryResponse; isLive: boolean }> {
  try {
    const params = new URLSearchParams();
    if (deptId && deptId.toUpperCase() !== "ALL") params.append("dept_id", deptId);
    if (search && search.trim()) params.append("search", search.trim());
    params.append("limit", limit.toString());

    const url = `${API_BASE}/faculty/directory?${params.toString()}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: FacultyDirectoryResponse = await res.json();
    return { data, isLive: true };
  } catch (err) {
    console.warn("fetchFacultyDirectory live fetch failed, serving fallback:", err);
    // Strip common honorifics before filtering the fallback list
    const cleanSearch = search
      ? search.trim().replace(/^(dr\.?|prof\.?|mr\.?|mrs\.?|ms\.?)\s+/i, "").trim()
      : undefined;
    let filtered = FALLBACK_DIRECTORY;
    if (deptId && deptId.toUpperCase() !== "ALL") {
      filtered = filtered.filter((f) => f.dept_id === deptId);
    }
    if (cleanSearch) {
      filtered = filtered.filter((f) =>
        f.name.toLowerCase().includes(cleanSearch.toLowerCase()) ||
        f.top_areas.some((a) => a.toLowerCase().includes(cleanSearch.toLowerCase()))
      );
    }
    return {
      data: {
        total: filtered.length,
        faculty: filtered,
      },
      isLive: false,
    };
  }
}

export async function fetchFacultyDossier(
  facultyId: string,
  nocache: boolean = false
): Promise<{ data: FacultyDossier; isLive: boolean }> {
  try {
    const url = `${API_BASE}/faculty/${encodeURIComponent(facultyId)}/dossier${
      nocache ? "?nocache=true" : ""
    }`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: FacultyDossier = await res.json();
    return { data, isLive: true };
  } catch (err) {
    console.warn(`fetchFacultyDossier(${facultyId}) live fetch failed, serving fallback:`, err);
    return {
      data: {
        ...FALLBACK_DOSSIER,
        faculty_id: facultyId,
      },
      isLive: false,
    };
  }
}
