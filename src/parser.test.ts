import { describe, expect, it } from 'vitest';
import { normalizeAnswer, parseQuizTemplate } from './parser.js';
import { TEMPLATE_CONTOH } from './template-contoh.js';
import { demoQuiz, getDemoTemplate } from './demo.js';
import type { MultipleChoiceQuestion, Question, ShortAnswerQuestion } from './types.js';

/** Mengambil soal yang pasti berhasil, supaya tes lainnya tidak perlu menulis `!` di mana-mana. */
function parsed(text: string): Question[] {
  const result = parseQuizTemplate(text);
  if (!result.success || !result.quiz) throw new Error(result.error ?? 'parse gagal');
  return result.quiz.questions;
}

function alone(text: string): Question {
  const questions = parsed(text);
  expect(questions).toHaveLength(1);
  return questions[0];
}

describe('template contoh', () => {
  it('terbaca seluruhnya, termasuk soal multi-baris', () => {
    const questions = parsed(TEMPLATE_CONTOH);
    expect(questions).toHaveLength(6);
    expect(questions[2].type).toBe('multiple-choice');
    expect(questions[2].text).toBe(
      'Perhatikan pernyataan berikut.\nAir mendidih pada suhu 100 derajat Celsius dan membeku pada 0 derajat Celsius.',
    );
  });

  it('menyebut setiap penanda yang dipakai prompt', () => {
    // Penanda ini yang disalin guru dari template; kalau salah satunya hilang dari contoh,
    // berkas yang ditulis mengikuti contoh akan ditolak parser.
    for (const marker of ['Title:', 'Answer:', 'A. ', 'B. ', 'C. ', 'D. ', 'Image:', '|']) {
      expect(TEMPLATE_CONTOH).toContain(marker);
    }

    const questions = parsed(TEMPLATE_CONTOH);
    const shortAnswer = questions[5] as ShortAnswerQuestion;
    expect(shortAnswer.type).toBe('short-answer');
    expect(shortAnswer.acceptedAnswers).toEqual(['Newton', 'N']);
  });
});

describe('soal multi-baris', () => {
  it('menyimpan pemisah baris pada teks soal pilihan ganda', () => {
    const question = alone(`1. Perhatikan tabel berikut.
Apel 3 buah
Budi 4 buah
A. 3
B. 4
C. 5
D. 6
Answer: B`) as MultipleChoiceQuestion;

    expect(question.type).toBe('multiple-choice');
    expect(question.text).toBe('Perhatikan tabel berikut.\nApel 3 buah\nBudi 4 buah');
    expect(question.options).toEqual(['3', '4', '5', '6']);
  });

  it('tidak menganggap soal pilihan ganda menjadi isian', () => {
    const questions = parsed(`1. Bacalah kutipan berikut.
"Belajarlah dengan tekun."
Apa pesan kutipan tersebut?
A. rajin
B. tekun
C. malas
D. cepat
Answer: B

2. 2 + 2 = ...
Answer: 4`);

    expect(questions.map((question) => question.type)).toEqual(['multiple-choice', 'short-answer']);
    expect((questions[0] as MultipleChoiceQuestion).correctAnswer).toBe(1);
  });

  it('menerima penanda opsi (A) dan A)', () => {
    const parens = alone(`1. Ibukota Indonesia adalah...
(A) Bandung
(B) Jakarta
(C) Surabaya
(D) Medan
Answer: B`) as MultipleChoiceQuestion;
    expect(parens.type).toBe('multiple-choice');
    expect(parens.options[1]).toBe('Jakarta');

    const half = alone(`1. Ibukota Indonesia adalah...
A) Bandung
B) Jakarta
C) Surabaya
D) Medan
Answer: C`) as MultipleChoiceQuestion;
    expect(half.options[2]).toBe('Surabaya');
    expect(half.correctAnswer).toBe(2);
  });

  it('membaca opsi dalam urutan huruf, bukan urutan tulis', () => {
    const question = alone(`1. Pilih satu.
C. tiga
A. satu
D. empat
B. dua
Answer: B`) as MultipleChoiceQuestion;
    expect(question.options).toEqual(['satu', 'dua', 'tiga', 'empat']);
    expect(question.correctAnswer).toBe(1);
  });

  it('menyambung opsi yang teksnya membungkus ke baris berikutnya', () => {
    const question = alone(`1. Manakah pernyataan yang benar?
A. Air mendidih pada suhu seratus derajat
Celsius di tekanan satu atmosfer
B. Air membeku pada suhu sepuluh derajat
C. Air mendidih pada suhu nol derajat
D. Air membeku pada suhu seratus derajat
Answer: A`) as MultipleChoiceQuestion;

    expect(question.options[0]).toBe(
      'Air mendidih pada suhu seratus derajat Celsius di tekanan satu atmosfer',
    );
    expect(question.correctAnswer).toBe(0);
  });

  it('membaca isian singkat multi-baris', () => {
    const question = alone(`1. Jelaskan proses fotosintesis.
Sebutkan bahan dan hasilnya.
Answer: karbondioksida dan air`) as ShortAnswerQuestion;
    expect(question.type).toBe('short-answer');
    expect(question.text).toBe('Jelaskan proses fotosintesis.\nSebutkan bahan dan hasilnya.');
    expect(question.acceptedAnswers).toEqual(['karbondioksida dan air']);
  });
});

describe('komentar, nomor bolong, dan gambar', () => {
  it('mengabaikan komentar dan baris kosong', () => {
    const questions = parsed(`# komentar di atas

Title: Uji

1. Satu?
Answer: a

# komentar di tengah


5. Lima?
Answer: b`);
    expect(questions).toHaveLength(2);
    expect(questions.map((question) => question.id)).toEqual([1, 2]);
  });

  it('menempatkan baris Image: di tengah soal sebagai gambar, bukan teks', () => {
    const question = alone(`1. Perhatikan diagram.
Image: https://contoh.sch.id/trakea.png | Trakea
A. Bronkus
B. Trakea
C. Alveolus
D. Diafragma
Answer: B`) as MultipleChoiceQuestion;

    expect(question.text).toBe('Perhatikan diagram.');

    expect(question.images).toHaveLength(1);
    expect(question.images?.[0].origin).toBe('remote');
    expect(question.images?.[0].alt).toBe('Trakea');
  });
});

describe('berkas yang bermasalah', () => {
  it('menyebut nomor soal kalau opsinya kurang dari empat', () => {
    const result = parseQuizTemplate(`1. Pilih satu.
A. satu
B. dua
C. tiga
Answer: A`);
    expect(result.success).toBe(false);
    expect(result.errorQuestion).toBe(1);
    expect(result.error).toContain('Soal 1');
  });

  it('menolak pilihan ganda yang Answer: bukan huruf', () => {
    const result = parseQuizTemplate(`1. Pilih satu.
A. satu
B. dua
C. tiga
D. empat
Answer: satu`);
    expect(result.success).toBe(false);
    expect(result.error).toContain('huruf');
  });

  it('menolak isian singkat tanpa Answer:', () => {
    const result = parseQuizTemplate('1. Soal tanpa jawaban');
    expect(result.success).toBe(false);
    expect(result.error).toContain('isian singkat');
  });

  it('menolak berkas tanpa soal', () => {
    const result = parseQuizTemplate('# hanya komentar\nTitle: kosong');
    expect(result.success).toBe(false);
  });

  it('menolak lebih dari tiga gambar pada satu soal', () => {
    const result = parseQuizTemplate(`1. Soal bergambar?
Image: a.png
Image: b.png
Image: c.png
Image: d.png
Answer: x`);
    expect(result.success).toBe(false);
    expect(result.error).toContain('3 gambar');
  });
});

describe('contoh kuis bawaan', () => {
  it('putar balik: template contoh menghasilkan soal yang sama dengan demoQuiz', () => {
    const questions = parsed(getDemoTemplate());
    expect(questions).toHaveLength(demoQuiz.questions.length);

    questions.forEach((question, index) => {
      const expected = demoQuiz.questions[index];
      expect(question.type).toBe(expected.type);
      expect(question.text).toBe(expected.text);
      if (question.type === 'multiple-choice' && expected.type === 'multiple-choice') {
        expect(question.options).toEqual(expected.options);
        expect(question.correctAnswer).toBe(expected.correctAnswer);
      }
      if (question.type === 'short-answer' && expected.type === 'short-answer') {
        expect(question.acceptedAnswers).toEqual(expected.acceptedAnswers);
      }
    });
  });
});

describe('normalizeAnswer', () => {
  it('merapikan spasi dan huruf besar', () => {
    expect(normalizeAnswer('  Newton ')).toBe('newton');
  });
});
