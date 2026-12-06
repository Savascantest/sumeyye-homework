import fs from 'node:fs';
import path from 'node:path';
import { collectArchitectureV1PackageErrors } from './lib/architecture-v1-package.mjs';
import { collectContextualPracticeErrors } from './lib/contextual-practice.mjs';

const root = path.resolve('public/homeworks');
const index = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8'));
const gameKey = { learn: 'learn', read: 'read', listen: 'listening', sort: 'sort', order: 'order', quiz: 'quizzes', writing: 'writing', exam: 'exam' };
const errors = [];

function requireValue(value, message) {
  if (!value || (Array.isArray(value) && value.length === 0)) errors.push(message);
}

for (const lesson of index.lessons || []) {
  const file = path.join(root, lesson.path);
  if (!fs.existsSync(file)) {
    errors.push(`${lesson.id}: package file is missing`);
    continue;
  }
  const homework = JSON.parse(fs.readFileSync(file, 'utf8'));
  errors.push(...collectArchitectureV1PackageErrors(homework).map((error) => `${lesson.id}: ${error}`));
  errors.push(...collectContextualPracticeErrors(homework).map((error) => `${lesson.id}: ${error}`));
  const sections = (homework.sections || []).map((section) => typeof section === 'string' ? section : section.id);
  requireValue(homework.id, `${lesson.id}: id is missing`);
  requireValue(homework.game, `${lesson.id}: game data is missing`);
  if (homework.quizPractice) {
    requireValue(homework.quizPractice.label, `${lesson.id}: quiz practice label is missing`);
    requireValue(homework.quizPractice.path, `${lesson.id}: quiz practice path is missing`);
    const activityPath = homework.quizPractice.path || '';
    if (activityPath.includes('..') || !activityPath.endsWith('.html')) {
      errors.push(`${lesson.id}: quiz practice path must be a safe HTML path`);
    } else if (!fs.existsSync(path.join(root, activityPath))) {
      errors.push(`${lesson.id}: quiz practice HTML is missing`);
    }
  }
  for (const section of sections) {
    if (!gameKey[section]) errors.push(`${lesson.id}: unknown tab ${section}`);
    else requireValue(homework.game?.[gameKey[section]], `${lesson.id}: ${section} tab has no data`);
  }
  if (sections.includes('read')) {
    requireValue(homework.game.read.tokens, `${lesson.id}: reading tokens are missing`);
    requireValue(homework.game.read.questions, `${lesson.id}: reading questions are missing`);
    if (homework.game.read.extra) {
      requireValue(homework.game.read.extra.paragraphs, `${lesson.id}: long reading paragraphs are missing`);
      requireValue(homework.game.read.extra.questions, `${lesson.id}: long reading questions are missing`);
    }
  }
  if (sections.includes('listen')) {
    requireValue(homework.game.listening.url, `${lesson.id}: listening URL is missing`);
    requireValue(homework.game.listening.questions, `${lesson.id}: listening questions are missing`);
  }
  if (sections.includes('exam')) {
    requireValue(homework.game.exam.title, `${lesson.id}: exam title is missing`);
    requireValue(homework.game.exam.formats, `${lesson.id}: exam formats are missing`);
    for (const format of homework.game.exam.formats || []) requireValue(format.items, `${lesson.id}: exam format ${format.id || '(unknown)'} has no items`);
  }
}

if (errors.length) {
  console.error(`Homework validation failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Validated ${index.lessons.length} homework packages and all declared tabs.`);
