// What the interface is showing. Everything that more than one file changes is here; the rest stays with the file it belongs to.
export const state = {
  last: null, // the data as it was read or saved; another version of it replaces it whole
  data: null, // the same, once the fields below are made from it (model.js). Subjects go by a short key, "ALG"
  names: {}, subjects: {}, icons: {}, // by the key: the name, what is known of it, the path of the icon
  terms: [], open: [], exams: [], // signed up for (with hand-ins), free, all exams for the timetable
  week: [], files: [], quizzes: [], done: [], outlines: [], handins: [],
  konto: null, docs: null, // the canteen account and the documents, once they are asked for
  generation: 0, // raised by every deletion: whatever was being read by then is thrown away when it arrives
  // the loading
  busy: false, step: 'study', count: 0, status: '', offline: '', tried: 0, // offline: '', 'login' or 'error'; tried: when IS was last asked
  // what the student has picked on the pages
  weekOffset: 0, termFilter: '', fileFilter: '', fileQuery: '',
  campusView: null, campusFloor: null, // null: follows what comes next
  menuDay: '', // of the canteen menu; empty: the next day with food
  editing: false, drag: null, // the board of tiles
};
