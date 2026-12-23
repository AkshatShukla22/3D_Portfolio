import Hero from '../models/Hero.js';
import Education from '../models/Education.js';

const defaults = [
  { institution: 'Bansal College of Engineering', degree: 'B.Tech in Computer Science & Engineering', fieldOfStudy: '', startYear: '2021', endYear: '2025', status: 'Completed', summary: 'Rigorous foundation in computer science principles, data structures, algorithms, operating systems, and full-stack software architecture.', highlights: ['Data Structures & Algorithms', 'Database Systems', 'Software Engineering', 'Web Technologies'] },
  { institution: "St. Paul's School", degree: 'Higher Secondary Certificate (Class XII)', fieldOfStudy: '', startYear: '2019', endYear: '2021', status: 'Completed', summary: 'Advanced secondary education with focused coursework in Physics, Chemistry, and Mathematics (PCM), establishing analytical and problem-solving disciplines.', highlights: ['Mathematics', 'Physics', 'Computer Applications'] },
  { institution: "St. Paul's School", degree: 'Secondary School Certificate (Class X)', fieldOfStudy: '', startYear: '2018', endYear: '2019', status: 'Completed', summary: 'Comprehensive secondary education with strong grounding in scientific reasoning, mathematics, and foundational computing principles.', highlights: ['Core Sciences', 'Mathematics', 'Foundational Computing'] },
];

let initialization;
export function ensureEducationInitialized() {
  if (!initialization) initialization = (async () => {
    const profile = await Hero.findOne().select('educationInitialized').lean();
    if (profile?.educationInitialized) return;
    if (await Education.countDocuments() === 0) {
      // Fixed migration IDs make concurrent first reads idempotent.
      await Education.bulkWrite(defaults.map((item, index) => ({ updateOne: {
        filter: { _id: `00000000000000000000e00${index + 1}` },
        update: { $setOnInsert: { ...item, order: index } }, upsert: true,
      } })));
    }
    await Hero.updateOne({}, { $set: { educationInitialized: true } }, { upsert: true });
  })().catch(error => { initialization = null; throw error; });
  return initialization;
}
