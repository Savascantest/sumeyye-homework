import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const lessonId = 'homework-2026-12-06-classroom-life-learning-quiz';
const lessonRoot = new URL(`../public/homeworks/${lessonId}/`, import.meta.url);

test('6 December quiz activity remains indexed without removing the earlier lesson', async () => {
  const index = JSON.parse(await readFile(new URL('../public/homeworks/index.json', import.meta.url), 'utf8'));
  assert.ok(index.lessons.some((lesson) => lesson.id === lessonId));
  assert.ok(index.lessons.some((lesson) => lesson.id === 'homework-2026-12-05-founder-business-listening'));

  const homework = JSON.parse(await readFile(new URL('homework.json', lessonRoot), 'utf8'));
  assert.equal(homework.student, 'Miray');
  assert.equal(homework.lessonDate, '2026-12-06');
  assert.equal(homework.quizPractice.label, 'Quiz Practice');
  assert.equal(homework.quizPractice.path, `${lessonId}/quiz-practice.html`);
});

test('quiz file remains byte-identical to the supplied activity and contains no private meeting data', async () => {
  const quiz = await readFile(new URL('quiz.html', lessonRoot));
  assert.equal(createHash('sha256').update(quiz).digest('hex'), '48f35b05442f49f8a7d3de6bef4d3ed98d1aaf198fb17fc9ff804e89d55878c1');

  const html = quiz.toString('utf8');
  const textHtml = html.replace(/data:audio\/wav;base64,[A-Za-z0-9+/=]+/, '[EMBEDDED_WAV]');
  assert.doesNotMatch(textHtml, /Zoom|meeting_uuid|982143A5|C:\\Users\\|@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/i);
  assert.match(html, /name="viewport"/i);
  assert.match(html, /@media\s*\(max-width:/i);
  assert.match(html, /multi-english\.grade7\.theme2\.v1/);
  for (const section of ['read', 'vocab', 'listen', 'verbs', 'tags', 'match', 'cloze', 'edit']) {
    assert.match(html, new RegExp(`id:\\s*['"]${section}['"]`));
  }
  assert.match(html, /Results/);

  const urls = [...html.matchAll(/https?:\/\/[^'"\s<>)]+/g)].map((match) => match[0]);
  assert.ok(urls.length >= 4);
  assert.ok(urls.every((url) => url.startsWith('https://tymm.meb.gov.tr/') || url.startsWith('https://learnenglishteens.britishcouncil.org/')));

  const audio = html.match(/data:audio\/wav;base64,([A-Za-z0-9+/=]+)/);
  assert.ok(audio, 'embedded WAV is missing');
  const wav = Buffer.from(audio[1], 'base64');
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE');
  assert.equal(wav.includes(Buffer.from('LIST')), false, 'embedded WAV should not contain a metadata LIST chunk');

  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map((match) => match[1]);
  assert.ok(scripts.length > 0);
  for (const script of scripts) assert.doesNotThrow(() => new Function(script));
});

test('quiz wrapper provides responsive same-page activity and a return control', async () => {
  const wrapper = await readFile(new URL('quiz-practice.html', lessonRoot), 'utf8');
  assert.match(wrapper, /<iframe[^>]+src="\.\/quiz\.html"/i);
  assert.match(wrapper, /history\.back\(\)/);
  assert.match(wrapper, /Ödeve dön/);
  assert.match(wrapper, /100dvh/);
  assert.match(wrapper, /@media\(max-width:560px\)/);
});
