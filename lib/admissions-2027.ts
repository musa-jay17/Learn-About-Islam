export const admissions2027 = [
  {
    "title": "Certificate in Qur’anic Reading and Tajweed",
    "department": "Qur’anic Studies and Islamic Sciences",
    "duration": "2 years",
    "schedule": "2:00 p.m. – 6:10 p.m.",
    "target": 70,
    "entry": "No prior Islamic or Arabic language background is required. Beginners who cannot read or write Arabic are encouraged to apply.",
    "courses": [
      "Qirā’ah (Qur’anic Reading)",
      "Kitābah (Arabic Writing)",
      "Qur’an",
      "Tajweed",
      "Imlā’ wa Khaṭṭ (Dictation and Handwriting)",
      "Tarjamah (Translation)"
    ]
  },
  {
    "title": "Diploma in Islamic Studies",
    "department": "Qur’anic Studies and Islamic Sciences",
    "duration": "3 years",
    "schedule": "12:00 noon – 6:10 p.m.",
    "target": 50,
    "entry": "Certificate in Arabic Language or equivalent qualification, or an entrance examination. Applicants must be able to understand and communicate in Arabic.",
    "courses": [
      "Qur’an",
      "Tafseer",
      "Arabic Language",
      "Nahw (Arabic Grammar)",
      "Fiqh (Islamic Jurisprudence)",
      "Seerah (Prophetic Biography)",
      "Tawheed (Islamic Monotheism)",
      "Hadith",
      "‘Uloom al-Qur’an (Qur’anic Sciences)",
      "Mustalah al-Hadith (Hadith Terminology)",
      "Other related Islamic sciences"
    ]
  },
  {
    "title": "Certificate in Arabic Language",
    "department": "Arabic Language and Linguistics",
    "duration": "2 years",
    "schedule": "2:00 p.m. – 6:10 p.m.",
    "target": 30,
    "entry": "Certificate in Reading and Writing, or satisfactory ability to read and write Arabic.",
    "courses": [
      "Qirā’ah (Reading)",
      "Arabic Language",
      "Ta‘beer (Composition and Expression)",
      "Nahw (Grammar)",
      "Muhādathah (Conversational Arabic)",
      "Other foundational Arabic language subjects"
    ]
  },
  {
    "title": "Diploma in Arabic Language and Linguistics",
    "department": "Arabic Language and Linguistics",
    "duration": null,
    "schedule": "12:00 noon – 6:10 p.m.",
    "target": 50,
    "entry": "Certificate in Arabic Language or equivalent qualification, or an entrance examination. Applicants must be able to understand and communicate in Arabic.",
    "courses": [
      "Nahw (Grammar)",
      "Sarf (Morphology)",
      "Balāghah (Arabic Rhetoric)",
      "Ta‘beer (Composition and Expression)",
      "Qirā’ah (Reading)",
      "Muhādathah (Conversational Arabic)",
      "Advanced Arabic Language Studies"
    ]
  }
] as const;
export const admissionProgrammeNames = admissions2027.map(p=>p.title);
