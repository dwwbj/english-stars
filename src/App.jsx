// =============================================
// EnglishStars — Supabase 연동 완성본
// 
// 사용법:
// 1. npm create vite@latest english-stars -- --template react
// 2. cd english-stars
// 3. npm install @supabase/supabase-js
// 4. 아래 SUPABASE_URL, SUPABASE_ANON_KEY를 본인 값으로 교체
// 5. npm run dev
// =============================================

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

// ─── Supabase 설정 ───────────────────────────
// .env 파일에 넣거나 직접 입력하세요
const SUPABASE_URL = "https://ihmtrdfhqejjtxhevydv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Oz5mIQ-YGbZjeprguXlUaA_A4g4tLuq";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ─────────────────────────────────────────────
// LESSON DATA (고정 콘텐츠)
// ─────────────────────────────────────────────
const LESSONS = [
  {
    id: "lesson1", unit: "Unit 1", title: "Animals 🐾",
    words: [
      { en: "cat", ko: "고양이", emoji: "🐱" },
      { en: "dog", ko: "강아지", emoji: "🐶" },
      { en: "bird", ko: "새", emoji: "🐦" },
      { en: "fish", ko: "물고기", emoji: "🐟" },
      { en: "rabbit", ko: "토끼", emoji: "🐰" },
    ],
    quizzes: [
      { type: "mc", question: "고양이를 영어로 하면?", options: ["dog", "cat", "bird", "fish"], answer: "cat" },
      { type: "mc", question: "🐶 는 영어로?", options: ["cat", "rabbit", "dog", "bird"], answer: "dog" },
      { type: "fill", question: "새는 영어로 _____ 이에요.", answer: "bird", hint: "b _ _ d" },
      { type: "fill", question: "토끼는 영어로 _____ 이에요.", answer: "rabbit", hint: "r _ _ b _ t" },
    ]
  },
  {
    id: "lesson2", unit: "Unit 2", title: "Colors 🌈",
    words: [
      { en: "red", ko: "빨간색", emoji: "🔴" },
      { en: "blue", ko: "파란색", emoji: "🔵" },
      { en: "yellow", ko: "노란색", emoji: "🟡" },
      { en: "green", ko: "초록색", emoji: "🟢" },
      { en: "pink", ko: "분홍색", emoji: "🩷" },
    ],
    quizzes: [
      { type: "mc", question: "빨간색을 영어로 하면?", options: ["blue", "red", "green", "pink"], answer: "red" },
      { type: "mc", question: "🔵 는 영어로?", options: ["yellow", "red", "pink", "blue"], answer: "blue" },
      { type: "fill", question: "초록색은 영어로 _____ 이에요.", answer: "green", hint: "g _ _ _ n" },
    ]
  },
  {
    id: "lesson3", unit: "Unit 3", title: "Food 🍎",
    words: [
      { en: "apple", ko: "사과", emoji: "🍎" },
      { en: "milk", ko: "우유", emoji: "🥛" },
      { en: "bread", ko: "빵", emoji: "🍞" },
      { en: "rice", ko: "밥", emoji: "🍚" },
      { en: "egg", ko: "계란", emoji: "🥚" },
    ],
    quizzes: [
      { type: "mc", question: "사과를 영어로 하면?", options: ["milk", "bread", "apple", "egg"], answer: "apple" },
      { type: "fill", question: "우유는 영어로 _____ 이에요.", answer: "milk", hint: "m _ _ k" },
      { type: "fill", question: "빵은 영어로 _____ 이에요.", answer: "bread", hint: "b _ _ _ d" },
    ]
  }
];

// ─────────────────────────────────────────────
// AI GRADING (Claude API)
// ─────────────────────────────────────────────
async function gradeWithAI(question, answer, studentAnswer) {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 300,
        messages: [{
          role: "user",
          content: `You are grading a 3rd grade elementary school student's English answer.
Question: "${question}"
Correct answer: "${answer}"
Student's answer: "${studentAnswer}"
Rules: Be lenient with minor spelling mistakes (1 letter OK). Accept if meaning is clearly correct.
Respond ONLY as JSON (no markdown):
{"correct": true/false, "score": 0-100, "feedback_ko": "한국어 피드백 1줄"}`
        }]
      })
    });
    const data = await res.json();
    const text = data.content?.[0]?.text || "";
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    const isCorrect = studentAnswer.toLowerCase().trim() === answer.toLowerCase().trim();
    return {
      correct: isCorrect,
      score: isCorrect ? 100 : 0,
      feedback_ko: isCorrect ? "정답이에요! 잘했어요 🎉" : `정답은 '${answer}'예요. 다시 도전해봐요!`
    };
  }
}

// ─────────────────────────────────────────────
// SUPABASE API HELPERS
// ─────────────────────────────────────────────

// 교사 로그인
export async function loginTeacher(username, password) {
  const { data, error } = await supabase
    .from("teachers")
    .select("*")
    .eq("username", username)
    .eq("password", password)
    .single();
  if (error || !data) throw new Error("아이디 또는 비밀번호가 틀렸어요.");
  return data;
}

// 학생 로그인
export async function loginStudent(username, password) {
  const { data, error } = await supabase
    .from("students")
    .select("*, classes(name, emoji)")
    .eq("username", username)
    .eq("password", password)
    .single();
  if (error || !data) throw new Error("아이디 또는 비밀번호가 틀렸어요.");
  return data;
}

// 반 목록 조회
export async function fetchClasses(teacherId) {
  const { data, error } = await supabase
    .from("classes")
    .select("*")
    .eq("teacher_id", teacherId)
    .order("created_at");
  if (error) throw error;
  return data;
}

// 반 추가
export async function addClass(teacherId, name, emoji) {
  const { data, error } = await supabase
    .from("classes")
    .insert({ teacher_id: teacherId, name, emoji })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 반 수정
export async function updateClass(id, name, emoji) {
  const { error } = await supabase
    .from("classes")
    .update({ name, emoji })
    .eq("id", id);
  if (error) throw error;
}

// 반 삭제
export async function deleteClass(id) {
  const { error } = await supabase
    .from("classes")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

// 학생 목록 조회
export async function fetchStudents(classIds) {
  if (!classIds.length) return [];
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .in("class_id", classIds)
    .order("created_at");
  if (error) throw error;
  return data;
}

// 학생 추가
export async function addStudent({ classId, username, password, name, avatar }) {
  const { data, error } = await supabase
    .from("students")
    .insert({ class_id: classId, username, password, name, avatar })
    .select()
    .single();
  if (error) {
    if (error.code === "23505") throw new Error("이미 사용 중인 아이디예요.");
    throw error;
  }
  return data;
}

// 학생 수정
export async function updateStudent(id, fields) {
  const { error } = await supabase
    .from("students")
    .update(fields)
    .eq("id", id);
  if (error) {
    if (error.code === "23505") throw new Error("이미 사용 중인 아이디예요.");
    throw error;
  }
}

// 학생 삭제
export async function deleteStudent(id) {
  const { error } = await supabase
    .from("students")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

// 점수 목록 조회 (학생 ID 배열)
export async function fetchScores(studentIds) {
  if (!studentIds.length) return [];
  const { data, error } = await supabase
    .from("scores")
    .select("*")
    .in("student_id", studentIds);
  if (error) throw error;
  return data;
}

// 점수 저장 (upsert: 있으면 업데이트, 없으면 삽입)
export async function saveScore(studentId, lessonId, score) {
  const { error } = await supabase
    .from("scores")
    .upsert(
      { student_id: studentId, lesson_id: lessonId, score, submitted_at: new Date().toISOString() },
      { onConflict: "student_id,lesson_id" }
    );
  if (error) throw error;
}

// 학생 본인 점수 조회
export async function fetchMyScores(studentId) {
  const { data, error } = await supabase
    .from("scores")
    .select("*")
    .eq("student_id", studentId);
  if (error) throw error;
  // { lesson1: 85, lesson2: 90, ... } 형태로 변환
  return Object.fromEntries((data || []).map(s => [s.lesson_id, s.score]));
}

// ─── 과제 관련 API ───────────────────────────

// 과제 생성
export async function createAssignment({ teacherId, title, month, classIds, words, questions }) {
  const { data, error } = await supabase
    .from("assignments")
    .insert({ teacher_id: teacherId, title, month, class_ids: classIds, words, questions })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 교사: 본인 과제 목록
export async function fetchAssignments(teacherId) {
  const { data, error } = await supabase
    .from("assignments")
    .select("*")
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

// 학생: 내 과제 목록 (class_ids 배열에 포함된 것)
export async function fetchStudentAssignments(classId) {
  const { data, error } = await supabase
    .from("assignments")
    .select("*")
    .contains("class_ids", [classId])
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

// 과제 제출 저장
export async function submitAssignmentResult({ assignmentId, studentId, answers, score, wrongNotes }) {
  const { error } = await supabase
    .from("assignment_results")
    .upsert(
      { assignment_id: assignmentId, student_id: studentId, answers, score, wrong_notes: wrongNotes, submitted_at: new Date().toISOString() },
      { onConflict: "assignment_id,student_id" }
    );
  if (error) throw error;
}

// 학생: 과제 결과 조회
export async function fetchMyAssignmentResults(studentId) {
  const { data, error } = await supabase
    .from("assignment_results")
    .select("*")
    .eq("student_id", studentId);
  if (error) throw error;
  return Object.fromEntries((data || []).map(r => [r.assignment_id, r]));
}

// 교사: 특정 과제 결과 전체 조회
export async function fetchAssignmentResults(assignmentId) {
  const { data, error } = await supabase
    .from("assignment_results")
    .select("*, students(name, avatar, class_id)")
    .eq("assignment_id", assignmentId);
  if (error) throw error;
  return data || [];
}

// ─────────────────────────────────────────────
// AI 과제 문제 자동 생성
// ─────────────────────────────────────────────
async function generateAssignmentQuestions(month, words) {
  const wordList = words.map(w => `${w.en}(${w.ko})`).join(", ");
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 2000,
        messages: [{
          role: "user",
          content: `초등학교 3학년 영어 과제 문제를 만들어주세요.
단원: ${month}
단어 목록: ${wordList}

아래 4가지 유형으로 각 2문제씩, 총 8문제를 만들어주세요:
1. "pronunciation" - 발음 듣고 맞히기 (객관식 4지선다, 한글로 발음 표기)
2. "mc" - 객관식 (한글 뜻 보고 영어 단어 고르기, 4지선다)
3. "en_input" - 영단어 입력하기 (뜻/이모지 보고 영어로 쓰기)
4. "ko_en" - 한영 입력 (한글 보고 영어 쓰기)

JSON만 반환하세요 (마크다운 없이):
{
  "questions": [
    {
      "type": "pronunciation",
      "question": "[ 🐱 cat ] 이 단어의 발음은?",
      "pronunciation_display": "캣",
      "options": ["캣", "독", "버드", "피쉬"],
      "answer": "캣",
      "word_en": "cat",
      "word_ko": "고양이"
    },
    {
      "type": "mc",
      "question": "'고양이'를 영어로 하면?",
      "options": ["cat", "dog", "bird", "fish"],
      "answer": "cat",
      "word_en": "cat",
      "word_ko": "고양이"
    },
    {
      "type": "en_input",
      "question": "🐱 고양이를 영어로 쓰세요.",
      "answer": "cat",
      "hint": "c _ t",
      "word_en": "cat",
      "word_ko": "고양이"
    },
    {
      "type": "ko_en",
      "question": "한글을 보고 영어로 쓰세요: 고양이",
      "answer": "cat",
      "hint": "c _ t",
      "word_en": "cat",
      "word_ko": "고양이"
    }
  ]
}`
        }]
      })
    });
    const data = await res.json();
    const text = data.content?.[0]?.text || "";
    const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
    return parsed.questions;
  } catch (e) {
    console.error("AI 문제 생성 실패:", e);
    // 폴백: 기본 문제 생성
    return words.slice(0, 4).flatMap(w => ([
      { type: "mc", question: `'${w.ko}'를 영어로 하면?`, options: [w.en, ...words.filter(x=>x.en!==w.en).slice(0,3).map(x=>x.en)].sort(()=>Math.random()-.5), answer: w.en, word_en: w.en, word_ko: w.ko },
      { type: "ko_en", question: `한글을 보고 영어로 쓰세요: ${w.ko}`, answer: w.en, hint: w.en[0]+" _ ".repeat(w.en.length-1), word_en: w.en, word_ko: w.ko }
    ]));
  }
}

// AI 채점 (과제용 - 발음/선택형도 포함)
async function gradeAssignmentAnswer(question, answer, studentAnswer) {
  if (question.type === "mc" || question.type === "pronunciation") {
    const correct = studentAnswer === answer;
    return { correct, score: correct ? 100 : 0, feedback_ko: correct ? "정답이에요! 잘했어요 🎉" : `정답은 '${answer}'예요. 다시 도전해봐요!` };
  }
  return gradeWithAI(question.question, answer, studentAnswer);
}


const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Baloo+2:wght@700;800;900&display=swap');
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --sky:#e0f2fe;--blue:#3b82f6;--blue-dark:#1d4ed8;--blue-light:#dbeafe;
  --green:#22c55e;--green-light:#dcfce7;--green-dark:#15803d;
  --yellow:#f59e0b;--yellow-light:#fef3c7;
  --red:#ef4444;--red-light:#fee2e2;
  --purple:#8b5cf6;--purple-light:#ede9fe;
  --orange:#f97316;--orange-light:#ffedd5;--teal:#14b8a6;
  --bg:#f0f9ff;--card:#fff;--text:#1e293b;--muted:#64748b;
  --border:#e2e8f0;--radius:16px;
  --shadow:0 4px 24px rgba(0,0,0,0.07);--shadow-lg:0 8px 40px rgba(0,0,0,0.12);
}
body{font-family:'Nunito',sans-serif;background:var(--bg);color:var(--text);min-height:100vh;}

.landing{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(160deg,#0f172a 0%,#1e3a5f 50%,#0e4f6b 100%);position:relative;overflow:hidden;padding:24px;}
.landing-bg span{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(59,130,246,0.15),transparent 70%);animation:floatC 8s ease-in-out infinite;pointer-events:none;}
.landing-bg span:nth-child(1){width:600px;height:600px;top:-200px;left:-100px;}
.landing-bg span:nth-child(2){width:400px;height:400px;bottom:-100px;right:-80px;animation-delay:3s;}
.landing-bg span:nth-child(3){width:300px;height:300px;top:40%;left:60%;animation-delay:5s;}
@keyframes floatC{0%,100%{transform:translateY(0) scale(1);}50%{transform:translateY(-30px) scale(1.05);}}
.landing-logo{font-family:'Baloo 2',cursive;font-size:48px;font-weight:900;color:white;text-align:center;margin-bottom:8px;}
.landing-logo span{color:#fbbf24;}
.landing-sub{color:rgba(255,255,255,0.6);font-size:15px;font-weight:600;margin-bottom:48px;text-align:center;}
.role-cards{display:flex;gap:20px;flex-wrap:wrap;justify-content:center;}
.role-card{width:220px;background:rgba(255,255,255,0.08);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.15);border-radius:24px;padding:32px 24px;text-align:center;cursor:pointer;transition:all 0.25s;}
.role-card:hover{transform:translateY(-6px);background:rgba(255,255,255,0.15);border-color:rgba(255,255,255,0.3);box-shadow:0 20px 50px rgba(0,0,0,0.3);}
.role-icon{font-size:52px;margin-bottom:14px;}
.role-name{font-family:'Baloo 2',cursive;font-size:22px;font-weight:800;color:white;margin-bottom:6px;}
.role-desc{font-size:13px;color:rgba(255,255,255,0.55);font-weight:600;}

.login-page{min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#0f172a 0%,#1e3a5f 60%,#0e4f6b 100%);padding:24px;position:relative;overflow:hidden;}
.login-card{background:white;border-radius:28px;padding:40px 36px;width:100%;max-width:400px;box-shadow:var(--shadow-lg);position:relative;z-index:1;}
.login-header{text-align:center;margin-bottom:32px;}
.login-icon{font-size:48px;margin-bottom:10px;}
.login-title{font-family:'Baloo 2',cursive;font-size:26px;font-weight:800;color:var(--text);}
.login-subtitle{font-size:13px;color:var(--muted);font-weight:600;margin-top:4px;}
.form-group{margin-bottom:18px;}
.form-label{display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:7px;text-transform:uppercase;letter-spacing:.05em;}
.form-input{width:100%;padding:13px 16px;border-radius:12px;border:2px solid var(--border);font-family:'Nunito',sans-serif;font-size:16px;font-weight:600;outline:none;transition:all .2s;color:var(--text);}
.form-input:focus{border-color:var(--blue);box-shadow:0 0 0 3px rgba(59,130,246,.12);}
.form-input.err{border-color:var(--red);}
.error-msg{font-size:13px;color:var(--red);font-weight:700;margin-top:8px;}
.login-btn{width:100%;padding:15px;border-radius:14px;border:none;font-family:'Nunito',sans-serif;font-size:17px;font-weight:800;cursor:pointer;transition:all .2s;margin-top:6px;}
.btn-t{background:linear-gradient(135deg,#1d4ed8,#3b82f6);color:white;}
.btn-t:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(59,130,246,.4);}
.btn-s{background:linear-gradient(135deg,#059669,#22c55e);color:white;}
.btn-s:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(34,197,94,.4);}
.back-link{background:none;border:none;color:var(--muted);font-family:'Nunito',sans-serif;font-size:14px;font-weight:700;cursor:pointer;margin-top:18px;display:flex;align-items:center;gap:6px;justify-content:center;width:100%;transition:color .2s;}
.back-link:hover{color:var(--text);}
.demo-box{margin-top:14px;padding:12px 16px;background:#f8fafc;border-radius:12px;font-size:13px;color:var(--muted);font-weight:600;line-height:1.7;}

.app-shell{display:flex;flex-direction:column;min-height:100vh;}
.topbar{height:60px;display:flex;align-items:center;justify-content:space-between;padding:0 24px;position:sticky;top:0;z-index:100;}
.topbar-t{background:linear-gradient(135deg,#1d4ed8,#3b82f6);}
.topbar-s{background:linear-gradient(135deg,#047857,#10b981);}
.topbar-logo{font-family:'Baloo 2',cursive;font-size:20px;font-weight:800;color:white;}
.topbar-logo span{color:#fbbf24;}
.topbar-right{display:flex;align-items:center;gap:12px;}
.topbar-user{font-size:14px;font-weight:700;color:rgba(255,255,255,.85);}
.logout-btn{background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.25);color:white;padding:6px 14px;border-radius:20px;font-family:'Nunito',sans-serif;font-size:13px;font-weight:700;cursor:pointer;transition:all .2s;}
.logout-btn:hover{background:rgba(255,255,255,.25);}

.nav-tabs{display:flex;background:white;border-bottom:2px solid var(--border);padding:0 24px;gap:0;overflow-x:auto;}
.nav-tab{padding:14px 20px;font-size:14px;font-weight:700;border:none;background:none;cursor:pointer;color:var(--muted);border-bottom:3px solid transparent;margin-bottom:-2px;white-space:nowrap;transition:all .2s;display:flex;align-items:center;gap:6px;font-family:'Nunito',sans-serif;}
.nav-tab:hover{color:var(--text);}
.active-t{color:var(--blue-dark)!important;border-bottom-color:var(--blue)!important;}
.active-s{color:#047857!important;border-bottom-color:var(--green)!important;}

.main{flex:1;padding:28px 24px;max-width:1100px;margin:0 auto;width:100%;}
.card{background:var(--card);border-radius:var(--radius);box-shadow:var(--shadow);border:1px solid var(--border);overflow:hidden;margin-bottom:20px;}
.card-header{padding:18px 24px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;}
.card-title{font-size:17px;font-weight:800;display:flex;align-items:center;gap:8px;}
.card-body{padding:20px 24px;}

.stats-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px;margin-bottom:24px;}
.stat-card{background:white;border-radius:var(--radius);padding:20px;box-shadow:var(--shadow);border:2px solid var(--border);}
.stat-val{font-family:'Baloo 2',cursive;font-size:38px;font-weight:800;line-height:1;}
.stat-label{font-size:13px;color:var(--muted);font-weight:600;margin-top:4px;}

.data-table{width:100%;border-collapse:collapse;}
.data-table th{text-align:left;padding:10px 14px;font-size:12px;color:var(--muted);font-weight:800;border-bottom:2px solid var(--border);text-transform:uppercase;letter-spacing:.05em;}
.data-table td{padding:12px 14px;border-bottom:1px solid var(--border);font-size:14px;vertical-align:middle;}
.data-table tr:last-child td{border-bottom:none;}
.data-table tbody tr:hover td{background:#f8fafc;}

.btn{display:inline-flex;align-items:center;gap:6px;padding:9px 18px;border-radius:12px;border:none;font-family:'Nunito',sans-serif;font-size:14px;font-weight:700;cursor:pointer;transition:all .2s;}
.btn-primary{background:linear-gradient(135deg,var(--blue-dark),var(--blue));color:white;}
.btn-primary:hover{transform:translateY(-1px);box-shadow:0 5px 16px rgba(59,130,246,.35);}
.btn-success{background:linear-gradient(135deg,#059669,var(--green));color:white;}
.btn-success:hover{transform:translateY(-1px);box-shadow:0 5px 16px rgba(34,197,94,.35);}
.btn-danger{background:var(--red-light);color:var(--red);}
.btn-danger:hover{background:var(--red);color:white;}
.btn-ghost{background:none;border:2px solid var(--border);color:var(--muted);}
.btn-ghost:hover{border-color:var(--blue);color:var(--blue);}
.btn-sm{padding:5px 12px;font-size:13px;border-radius:9px;}
.btn-orange{background:linear-gradient(135deg,#ea580c,var(--orange));color:white;}
.btn-orange:hover{transform:translateY(-1px);box-shadow:0 5px 16px rgba(249,115,22,.35);}
.btn:disabled{opacity:.5;cursor:not-allowed;transform:none!important;box-shadow:none!important;}

.modal-overlay{position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(4px);z-index:200;display:flex;align-items:center;justify-content:center;padding:20px;animation:fadeIn .15s ease;}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
.modal{background:white;border-radius:24px;padding:32px;width:100%;max-width:480px;box-shadow:var(--shadow-lg);animation:slideUp .2s ease;}
@keyframes slideUp{from{transform:translateY(16px);opacity:0;}to{transform:translateY(0);opacity:1;}}
.modal-title{font-family:'Baloo 2',cursive;font-size:22px;font-weight:800;margin-bottom:22px;}
.modal-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:24px;}

.badge{display:inline-flex;align-items:center;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:800;}
.badge-blue{background:var(--blue-light);color:var(--blue-dark);}
.badge-green{background:var(--green-light);color:var(--green-dark);}
.badge-yellow{background:var(--yellow-light);color:#92400e;}
.badge-red{background:var(--red-light);color:var(--red);}
.badge-gray{background:#f1f5f9;color:var(--muted);}
.badge-purple{background:var(--purple-light);color:#5b21b6;}

.class-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;background:var(--blue-light);color:var(--blue-dark);border-radius:20px;font-size:13px;font-weight:700;cursor:pointer;border:2px solid transparent;transition:all .2s;}
.class-chip:hover,.class-chip.chip-active{background:var(--blue);color:white;}

.units-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;}
.unit-card{background:white;border-radius:var(--radius);border:2px solid var(--border);padding:22px;cursor:pointer;transition:all .2s;}
.unit-card:hover{border-color:var(--green);transform:translateY(-3px);box-shadow:0 10px 30px rgba(34,197,94,.15);}

.word-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:12px;margin-bottom:24px;}
.word-card{background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:2px solid #a7f3d0;border-radius:14px;padding:18px 12px;text-align:center;transition:all .2s;cursor:default;}
.word-card:hover{transform:scale(1.05);box-shadow:0 8px 20px rgba(16,185,129,.2);}

.quiz-wrap{max-width:580px;margin:0 auto;}
.quiz-prog-bar{height:8px;background:#e2e8f0;border-radius:4px;overflow:hidden;margin-bottom:6px;}
.quiz-prog-fill{height:100%;background:linear-gradient(90deg,var(--green),var(--teal));border-radius:4px;transition:width .4s;}
.quiz-box{background:white;border-radius:20px;padding:28px;box-shadow:var(--shadow);border:2px solid var(--border);}
.q-type-badge{display:inline-block;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:800;margin-bottom:12px;}
.q-mc{background:#dbeafe;color:#1d4ed8;}
.q-fill{background:var(--purple-light);color:#5b21b6;}
.q-text{font-size:22px;font-weight:800;margin-bottom:22px;line-height:1.4;}
.options-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.opt-btn{padding:14px;border-radius:14px;border:2px solid var(--border);background:white;font-family:'Nunito',sans-serif;font-size:17px;font-weight:700;cursor:pointer;transition:all .15s;}
.opt-btn:hover:not(:disabled){border-color:var(--green);background:#f0fdf4;}
.opt-btn.correct{border-color:var(--green);background:var(--green-light);color:var(--green-dark);}
.opt-btn.wrong{border-color:var(--red);background:var(--red-light);color:var(--red);}
.fill-inp{width:100%;padding:13px 16px;border-radius:14px;border:2px solid var(--border);font-family:'Nunito',sans-serif;font-size:18px;font-weight:700;outline:none;transition:all .2s;color:var(--text);}
.fill-inp:focus{border-color:var(--purple);box-shadow:0 0 0 3px rgba(139,92,246,.12);}
.fill-inp.correct{border-color:var(--green);background:var(--green-light);}
.fill-inp.wrong{border-color:var(--red);background:var(--red-light);}
.fill-hint{font-size:13px;color:var(--muted);font-weight:600;margin:6px 0 12px;}
.fb-box{margin-top:14px;padding:12px 16px;border-radius:12px;font-size:15px;font-weight:700;}
.fb-ok{background:var(--green-light);color:var(--green-dark);border:1px solid #86efac;}
.fb-no{background:var(--red-light);color:var(--red);border:1px solid #fca5a5;}
.submit-quiz-btn{width:100%;padding:15px;border-radius:14px;border:none;background:linear-gradient(135deg,#7c3aed,var(--purple));color:white;font-family:'Nunito',sans-serif;font-size:16px;font-weight:800;cursor:pointer;transition:all .2s;margin-top:14px;}
.submit-quiz-btn:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(124,58,237,.35);}
.submit-quiz-btn:disabled{opacity:.5;cursor:not-allowed;transform:none;}
.next-quiz-btn{width:100%;padding:15px;border-radius:14px;border:none;background:linear-gradient(135deg,#059669,var(--green));color:white;font-family:'Nunito',sans-serif;font-size:16px;font-weight:800;cursor:pointer;transition:all .2s;margin-top:10px;}
.next-quiz-btn:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(34,197,94,.35);}

.spinner{width:18px;height:18px;border:3px solid #e2e8f0;border-top-color:var(--purple);border-radius:50%;animation:spin .7s linear infinite;display:inline-block;}
@keyframes spin{to{transform:rotate(360deg);}}
.loading-row{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:14px;font-weight:600;padding:8px 0;}
.full-loader{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:60px;gap:14px;color:var(--muted);font-weight:600;font-size:15px;}
.full-loader .spinner{width:36px;height:36px;border-width:4px;}

.section-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;}
.section-title{font-family:'Baloo 2',cursive;font-size:22px;font-weight:800;}
.avatar{font-size:22px;margin-right:6px;}
.empty-state{text-align:center;padding:48px;color:var(--muted);}
.empty-state .ei{font-size:48px;margin-bottom:12px;}
.empty-state p{font-size:15px;font-weight:600;}
.score-bar-track{height:6px;background:#e2e8f0;border-radius:3px;overflow:hidden;margin-top:4px;}
.score-bar-fill{height:100%;border-radius:3px;transition:width .5s;}
.page-enter{animation:pageIn .25s ease;}
@keyframes pageIn{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
.warn-box{padding:14px 18px;background:#fffbeb;border:1px solid #fcd34d;border-radius:12px;font-size:14px;font-weight:600;margin-bottom:16px;}

/* 과제 생성 */
.word-tag{display:inline-flex;align-items:center;gap:5px;background:var(--blue-light);color:var(--blue-dark);padding:4px 10px;border-radius:20px;font-size:13px;font-weight:700;margin:3px;}
.word-tag button{background:none;border:none;cursor:pointer;color:var(--blue-dark);font-size:14px;line-height:1;padding:0 2px;opacity:.7;}
.word-tag button:hover{opacity:1;}
.word-input-row{display:flex;gap:8px;margin-bottom:12px;}
.assignment-card{background:white;border-radius:16px;padding:20px;border:2px solid var(--border);cursor:pointer;transition:all .2s;margin-bottom:12px;}
.assignment-card:hover{border-color:var(--purple);transform:translateY(-2px);box-shadow:0 8px 24px rgba(139,92,246,.12);}
.assignment-card.done{border-color:var(--green);background:linear-gradient(135deg,#f0fdf4,#dcfce7);}
.q-pronunciation{background:var(--orange-light);color:#c2410c;}
.q-ko-en{background:var(--purple-light);color:#5b21b6;}

/* 오답노트 */
.wrong-note-card{background:white;border-radius:14px;padding:18px;border:2px solid var(--red-light);margin-bottom:10px;}
.wrong-note-card .wn-word{font-size:20px;font-weight:800;color:var(--red);}
.wrong-note-card .wn-correct{font-size:16px;font-weight:700;color:var(--green-dark);margin-top:4px;}
.correct-note-card{background:white;border-radius:14px;padding:18px;border:2px solid #a7f3d0;margin-bottom:10px;}

/* AI 생성 로딩 */
.ai-gen-overlay{position:fixed;inset:0;background:rgba(15,23,42,.7);z-index:300;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;}
.ai-gen-box{background:white;border-radius:24px;padding:40px 48px;text-align:center;}
.ai-gen-box .big-spinner{width:52px;height:52px;border:5px solid #e2e8f0;border-top-color:var(--purple);border-radius:50%;animation:spin .8s linear infinite;margin:0 auto 16px;}
.ai-gen-box p{font-size:17px;font-weight:700;color:var(--text);}
.ai-gen-box small{font-size:13px;color:var(--muted);font-weight:600;}
.modal-lg{max-width:640px;}
`;

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function ScoreBadge({ score }) {
  if (score == null) return <span className="badge badge-gray">미제출</span>;
  if (score >= 90) return <span className="badge badge-green">{score}점</span>;
  if (score >= 70) return <span className="badge badge-yellow">{score}점</span>;
  return <span className="badge badge-red">{score}점</span>;
}
function scoreColor(s) {
  if (s >= 90) return "var(--green)";
  if (s >= 70) return "var(--yellow)";
  return "var(--red)";
}
const EMOJIS_CLS = ["🌟","🌈","🚀","🎯","🌸","🦋","⚡","🎨","🎵","🏆","🌊","🔥"];
const AVATARS = ["🐯","🦊","🐧","🐰","🦁","🐸","🐼","🦋","🐬","🦄","🐙","🦖"];

// ─────────────────────────────────────────────
// LANDING
// ─────────────────────────────────────────────
function LandingPage({ onSelect }) {
  return (
    <div className="landing">
      <div className="landing-bg" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <span /><span /><span />
      </div>
      <div className="landing-logo">English<span>Stars</span> ⭐</div>
      <div className="landing-sub">초등학교 3학년 영어 학습 플랫폼</div>
      <div className="role-cards">
        {[
          { role: "teacher", icon: "👩‍🏫", name: "교사", desc: "반 관리 · 과제 출제 · 성적 확인" },
          { role: "student", icon: "🎒", name: "학생", desc: "단어 학습 · 퀴즈 · 내 성적 보기" },
        ].map(r => (
          <div key={r.role} className="role-card" onClick={() => onSelect(r.role)}>
            <div className="role-icon">{r.icon}</div>
            <div className="role-name">{r.name}</div>
            <div className="role-desc">{r.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────────
function LoginPage({ role, onLogin, onBack }) {
  const [id, setId] = useState(""); const [pw, setPw] = useState("");
  const [err, setErr] = useState(""); const [loading, setLoading] = useState(false);
  const isT = role === "teacher";

  async function handleLogin() {
    setErr(""); setLoading(true);
    try {
      const user = isT ? await loginTeacher(id, pw) : await loginStudent(id, pw);
      onLogin({ role, ...user });
    } catch (e) { setErr(e.message); }
    setLoading(false);
  }

  return (
    <div className="login-page">
      <div className="landing-bg" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}><span /><span /><span /></div>
      <div className="login-card">
        <div className="login-header">
          <div className="login-icon">{isT ? "👩‍🏫" : "🎒"}</div>
          <div className="login-title">{isT ? "교사 로그인" : "학생 로그인"}</div>
          <div className="login-subtitle">{isT ? "선생님 계정으로 로그인하세요" : "선생님께 받은 아이디로 로그인하세요"}</div>
        </div>
        {["아이디", "비밀번호"].map((label, i) => (
          <div key={label} className="form-group">
            <label className="form-label">{label}</label>
            <input className={`form-input${err ? " err" : ""}`} type={i === 1 ? "password" : "text"}
              placeholder={label} value={i === 0 ? id : pw}
              onChange={e => i === 0 ? setId(e.target.value) : setPw(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleLogin()} autoFocus={i === 0} />
          </div>
        ))}
        {err && <div className="error-msg">⚠️ {err}</div>}
        <button className={`login-btn ${isT ? "btn-t" : "btn-s"}`} onClick={handleLogin} disabled={loading} style={{ marginTop: 20 }}>
          {loading ? "로그인 중..." : "로그인"}
        </button>
        <button className="back-link" onClick={onBack}>← 역할 선택으로 돌아가기</button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// TEACHER APP
// ─────────────────────────────────────────────
function TeacherApp({ user, onLogout }) {
  const [tab, setTab] = useState("dashboard");
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [scores, setScores] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cls = await fetchClasses(user.id);
      setClasses(cls);
      if (cls.length) {
        const ids = cls.map(c => c.id);
        const stus = await fetchStudents(ids);
        setStudents(stus);
        if (stus.length) {
          const sc = await fetchScores(stus.map(s => s.id));
          setScores(sc);
        }
      }
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [user.id]);

  useEffect(() => { load(); }, [load]);

  // 학생 점수 맵 { studentId: { lessonId: score } }
  const scoreMap = {};
  scores.forEach(s => {
    if (!scoreMap[s.student_id]) scoreMap[s.student_id] = {};
    scoreMap[s.student_id][s.lesson_id] = s.score;
  });

  const TABS = [
    { id: "dashboard", label: "📊 대시보드" },
    { id: "classes", label: "🏫 반 관리" },
    { id: "students", label: "👦 학생 관리" },
    { id: "scores", label: "📋 성적 현황" },
    { id: "assignments", label: "📝 과제 출제" },
  ];

  return (
    <div className="app-shell">
      <style>{STYLES}</style>
      <header className="topbar topbar-t">
        <div className="topbar-logo">English<span>Stars</span> ⭐</div>
        <div className="topbar-right">
          <span className="topbar-user">👩‍🏫 {user.name}</span>
          <button className="logout-btn" onClick={onLogout}>로그아웃</button>
        </div>
      </header>
      <nav className="nav-tabs">
        {TABS.map(t => <button key={t.id} className={`nav-tab ${tab === t.id ? "active-t" : ""}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </nav>
      <div className="main page-enter">
        {loading ? (
          <div className="full-loader"><div className="spinner" /><span>데이터 불러오는 중...</span></div>
        ) : (
          <>
            {tab === "dashboard" && <TeacherDashboard classes={classes} students={students} scoreMap={scoreMap} />}
            {tab === "classes" && <ClassManager user={user} classes={classes} reload={load} />}
            {tab === "students" && <StudentManager classes={classes} students={students} scoreMap={scoreMap} reload={load} />}
            {tab === "scores" && <ScoreBoard classes={classes} students={students} scoreMap={scoreMap} />}
            {tab === "assignments" && <AssignmentManager user={user} classes={classes} students={students} />}
          </>
        )}
      </div>
    </div>
  );
}

function TeacherDashboard({ classes, students, scoreMap }) {
  const allScores = students.flatMap(s => Object.values(scoreMap[s.id] || {}));
  const avg = allScores.length ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) : 0;
  const submitted = students.filter(s => Object.keys(scoreMap[s.id] || {}).length > 0);
  const highScorers = students.filter(s => {
    const vals = Object.values(scoreMap[s.id] || {});
    return vals.length && vals.every(v => v >= 90);
  });
  return (
    <div>
      <div className="section-head"><div className="section-title">📊 대시보드</div></div>
      <div className="stats-grid">
        {[
          { val: classes.length, label: "담당 반 수", color: "var(--blue)" },
          { val: students.length, label: "전체 학생 수", color: "var(--green)" },
          { val: submitted.length, label: "과제 제출 학생", color: "var(--orange)" },
          { val: `${avg}점`, label: "전체 평균", color: "var(--purple)" },
          { val: highScorers.length, label: "우수 학생 (90↑)", color: "var(--teal)" },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-val" style={{ color: s.color }}>{s.val}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="card-header"><div className="card-title">🏫 담당 반 현황</div></div>
        <div className="card-body">
          {classes.length === 0 ? (
            <div className="empty-state"><div className="ei">🏫</div><p>반 관리에서 반을 추가해보세요!</p></div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px,1fr))", gap: 14 }}>
              {classes.map(cls => {
                const clsStus = students.filter(s => s.class_id === cls.id);
                const clsScores = clsStus.flatMap(s => Object.values(scoreMap[s.id] || {}));
                const clsAvg = clsScores.length ? Math.round(clsScores.reduce((a, b) => a + b, 0) / clsScores.length) : null;
                return (
                  <div key={cls.id} style={{ background: "#f8fafc", borderRadius: 14, padding: 18, border: "1px solid var(--border)" }}>
                    <div style={{ fontSize: 28, marginBottom: 6 }}>{cls.emoji}</div>
                    <div style={{ fontWeight: 800, fontSize: 16 }}>{cls.name}</div>
                    <div style={{ fontSize: 13, color: "var(--muted)", margin: "6px 0 10px", fontWeight: 600 }}>학생 {clsStus.length}명 · 평균 {clsAvg ? `${clsAvg}점` : "-"}</div>
                    {clsAvg && <div className="score-bar-track"><div className="score-bar-fill" style={{ width: `${clsAvg}%`, background: scoreColor(clsAvg) }} /></div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ClassManager({ user, classes, reload }) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState(""); const [emoji, setEmoji] = useState("🌟");
  const [editId, setEditId] = useState(null); const [err, setErr] = useState(""); const [saving, setSaving] = useState(false);

  function open(cls = null) {
    setName(cls?.name || ""); setEmoji(cls?.emoji || "🌟"); setEditId(cls?.id || null); setErr(""); setShowModal(true);
  }
  async function save() {
    if (!name.trim()) { setErr("반 이름을 입력해주세요."); return; }
    setSaving(true);
    try {
      if (editId) await updateClass(editId, name.trim(), emoji);
      else await addClass(user.id, name.trim(), emoji);
      await reload(); setShowModal(false);
    } catch (e) { setErr(e.message); }
    setSaving(false);
  }
  async function del(id) {
    if (!window.confirm("반을 삭제하면 소속 학생도 삭제돼요. 계속할까요?")) return;
    await deleteClass(id); await reload();
  }

  return (
    <div>
      <div className="section-head">
        <div className="section-title">🏫 반 관리</div>
        <button className="btn btn-primary" onClick={() => open()}>+ 반 추가</button>
      </div>
      {classes.length === 0 ? (
        <div className="empty-state card" style={{ border: "none" }}><div className="ei">🏫</div><p>반을 추가해보세요!</p></div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 16 }}>
          {classes.map(cls => (
            <div key={cls.id} className="card" style={{ padding: 24 }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>{cls.emoji}</div>
              <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 20, fontWeight: 800, marginBottom: 4 }}>{cls.name}</div>
              <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600, marginBottom: 18 }}>
                생성일: {new Date(cls.created_at).toLocaleDateString("ko-KR")}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => open(cls)}>✏️ 수정</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(cls.id)}>🗑 삭제</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-title">{editId ? "반 수정" : "새 반 추가"}</div>
            <div className="form-group">
              <label className="form-label">반 이름</label>
              <input className="form-input" placeholder="예: 3학년 1반" value={name} onChange={e => setName(e.target.value)} autoFocus />
            </div>
            <div className="form-group">
              <label className="form-label">이모지</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {EMOJIS_CLS.map(e => (
                  <span key={e} onClick={() => setEmoji(e)} style={{ fontSize: 28, cursor: "pointer", padding: 6, borderRadius: 10, background: emoji === e ? "var(--blue-light)" : "transparent", border: `2px solid ${emoji === e ? "var(--blue)" : "transparent"}`, transition: "all .15s" }}>{e}</span>
                ))}
              </div>
            </div>
            {err && <div className="error-msg">⚠️ {err}</div>}
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>취소</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "저장 중..." : editId ? "저장" : "추가"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StudentManager({ classes, students, scoreMap, reload }) {
  const [filter, setFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ name: "", username: "", password: "", class_id: "", avatar: "🐯" });
  const [err, setErr] = useState(""); const [saving, setSaving] = useState(false);

  const filtered = filter === "all" ? students : students.filter(s => s.class_id === filter);

  function openAdd() {
    setForm({ name: "", username: "", password: "", class_id: classes[0]?.id || "", avatar: "🐯" });
    setEditId(null); setErr(""); setShowModal(true);
  }
  function openEdit(s) {
    setForm({ name: s.name, username: s.username, password: s.password, class_id: s.class_id, avatar: s.avatar });
    setEditId(s.id); setErr(""); setShowModal(true);
  }
  async function save() {
    if (!form.name.trim() || !form.username.trim() || !form.password.trim() || !form.class_id) { setErr("모든 항목을 입력해주세요."); return; }
    setSaving(true);
    try {
      if (editId) await updateStudent(editId, { name: form.name.trim(), username: form.username.trim(), password: form.password, class_id: form.class_id, avatar: form.avatar });
      else await addStudent({ classId: form.class_id, username: form.username.trim(), password: form.password, name: form.name.trim(), avatar: form.avatar });
      await reload(); setShowModal(false);
    } catch (e) { setErr(e.message); }
    setSaving(false);
  }
  async function del(id) {
    if (!window.confirm("학생을 삭제할까요?")) return;
    await deleteStudent(id); await reload();
  }

  return (
    <div>
      <div className="section-head">
        <div className="section-title">👦 학생 관리</div>
        <button className="btn btn-success" onClick={openAdd} disabled={!classes.length}>+ 학생 추가</button>
      </div>
      {!classes.length && <div className="warn-box">⚠️ 먼저 반을 만들어주세요.</div>}
      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        <span className={`class-chip ${filter === "all" ? "chip-active" : ""}`} onClick={() => setFilter("all")}>전체 ({students.length})</span>
        {classes.map(c => <span key={c.id} className={`class-chip ${filter === c.id ? "chip-active" : ""}`} onClick={() => setFilter(c.id)}>{c.emoji} {c.name} ({students.filter(s => s.class_id === c.id).length})</span>)}
      </div>
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: 40 }}><div className="ei">👦</div><p>학생이 없어요.</p></div>
          ) : (
            <table className="data-table">
              <thead><tr><th>학생</th><th>반</th><th>아이디</th><th>비밀번호</th><th>제출</th><th></th></tr></thead>
              <tbody>
                {filtered.map(s => {
                  const cls = classes.find(c => c.id === s.class_id);
                  const sub = Object.keys(scoreMap[s.id] || {}).length;
                  return (
                    <tr key={s.id}>
                      <td><span className="avatar">{s.avatar}</span><strong>{s.name}</strong></td>
                      <td><span className="badge badge-blue">{cls?.emoji} {cls?.name}</span></td>
                      <td><code style={{ background: "#f1f5f9", padding: "2px 8px", borderRadius: 6, fontSize: 13 }}>{s.username}</code></td>
                      <td><code style={{ background: "#f1f5f9", padding: "2px 8px", borderRadius: 6, fontSize: 13 }}>{s.password}</code></td>
                      <td><span className="badge badge-purple">{sub}/{LESSONS.length}</span></td>
                      <td><div style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(s)}>✏️</button>
                        <button className="btn btn-danger btn-sm" onClick={() => del(s.id)}>🗑</button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-title">{editId ? "학생 정보 수정" : "학생 추가"}</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">이름</label>
                <input className="form-input" placeholder="홍길동" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">반</label>
                <select className="form-input" value={form.class_id} onChange={e => setForm(f => ({ ...f, class_id: e.target.value }))} style={{ appearance: "auto" }}>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group" style={{ marginTop: 14 }}>
              <label className="form-label">아이디</label>
              <input className="form-input" placeholder="학생 로그인 아이디" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">비밀번호</label>
              <input className="form-input" placeholder="학생 비밀번호" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">아바타</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {AVATARS.map(a => <span key={a} onClick={() => setForm(f => ({ ...f, avatar: a }))} style={{ fontSize: 26, cursor: "pointer", padding: 6, borderRadius: 10, background: form.avatar === a ? "var(--green-light)" : "transparent", border: `2px solid ${form.avatar === a ? "var(--green)" : "transparent"}`, transition: "all .15s" }}>{a}</span>)}
              </div>
            </div>
            {err && <div className="error-msg">⚠️ {err}</div>}
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>취소</button>
              <button className="btn btn-success" onClick={save} disabled={saving}>{saving ? "저장 중..." : editId ? "저장" : "추가"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// ASSIGNMENT MANAGER (교사)
// ─────────────────────────────────────────────
function AssignmentManager({ user, classes, students }) {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [viewAssignment, setViewAssignment] = useState(null);

  useEffect(() => {
    fetchAssignments(user.id).then(a => { setAssignments(a); setLoading(false); });
  }, [user.id]);

  async function handleCreated(a) {
    setAssignments(prev => [a, ...prev]);
    setShowCreate(false);
  }

  if (loading) return <div className="full-loader"><div className="spinner" /><span>과제 불러오는 중...</span></div>;

  return (
    <div>
      <div className="section-head">
        <div className="section-title">📝 과제 출제</div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)} disabled={!classes.length}>+ 새 과제 만들기</button>
      </div>
      {!classes.length && <div className="warn-box">⚠️ 먼저 반을 만들어주세요.</div>}

      {assignments.length === 0 ? (
        <div className="card">
          <div className="empty-state" style={{ padding: 60 }}>
            <div className="ei">📝</div>
            <p>아직 출제한 과제가 없어요.<br/>단어를 입력하면 AI가 자동으로 문제를 만들어드려요!</p>
          </div>
        </div>
      ) : (
        <div>
          {assignments.map(a => {
            const targetClasses = classes.filter(c => (a.class_ids || []).includes(c.id));
            const targetStudents = students.filter(s => (a.class_ids || []).includes(s.class_id));
            return (
              <div key={a.id} className="assignment-card" onClick={() => setViewAssignment(a)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <span className="badge badge-purple" style={{ marginBottom: 8 }}>{a.month}</span>
                    <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 18, fontWeight: 800, marginBottom: 6 }}>{a.title}</div>
                    <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600 }}>
                      단어 {(a.words || []).length}개 · 문제 {(a.questions || []).length}문제 · {new Date(a.created_at).toLocaleDateString("ko-KR")}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    {targetClasses.map(c => <span key={c.id} className="badge badge-blue">{c.emoji} {c.name}</span>)}
                  </div>
                </div>
                <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 5 }}>
                  {(a.words || []).map(w => <span key={w.en} className="word-tag">{w.emoji || "📚"} {w.en} ({w.ko})</span>)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <AssignmentCreateModal
          user={user}
          classes={classes}
          onCreated={handleCreated}
          onClose={() => setShowCreate(false)}
        />
      )}

      {viewAssignment && (
        <AssignmentResultModal
          assignment={viewAssignment}
          classes={classes}
          students={students}
          onClose={() => setViewAssignment(null)}
        />
      )}
    </div>
  );
}

function AssignmentCreateModal({ user, classes, onCreated, onClose }) {
  const [title, setTitle] = useState("");
  const [month, setMonth] = useState("");
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [wordEn, setWordEn] = useState("");
  const [wordKo, setWordKo] = useState("");
  const [wordEmoji, setWordEmoji] = useState("");
  const [words, setWords] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [err, setErr] = useState("");

  function addWord() {
    if (!wordEn.trim() || !wordKo.trim()) return;
    if (words.find(w => w.en === wordEn.trim())) { setErr("이미 추가된 단어예요."); return; }
    setWords(prev => [...prev, { en: wordEn.trim().toLowerCase(), ko: wordKo.trim(), emoji: wordEmoji.trim() || "📚" }]);
    setWordEn(""); setWordKo(""); setWordEmoji(""); setErr("");
  }
  function removeWord(en) { setWords(prev => prev.filter(w => w.en !== en)); }
  function toggleClass(id) { setSelectedClasses(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]); }

  async function handleGenerate() {
    if (!title.trim()) { setErr("과제 제목을 입력해주세요."); return; }
    if (!month.trim()) { setErr("단원/월을 입력해주세요."); return; }
    if (words.length < 2) { setErr("단어를 2개 이상 추가해주세요."); return; }
    if (!selectedClasses.length) { setErr("과제를 낼 반을 선택해주세요."); return; }
    setErr(""); setGenerating(true);
    try {
      const questions = await generateAssignmentQuestions(month, words);
      const a = await createAssignment({
        teacherId: user.id,
        title: title.trim(),
        month: month.trim(),
        classIds: selectedClasses,
        words,
        questions,
      });
      onCreated(a);
    } catch (e) { setErr("과제 생성 중 오류가 발생했어요: " + e.message); setGenerating(false); }
  }

  return (
    <>
      {generating && (
        <div className="ai-gen-overlay">
          <div className="ai-gen-box">
            <div className="big-spinner" />
            <p>AI가 문제를 만들고 있어요...</p>
            <small>단어 {words.length}개로 4가지 유형 문제 생성 중 ✨</small>
          </div>
        </div>
      )}
      <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
        <div className="modal modal-lg" style={{ maxHeight: "90vh", overflowY: "auto" }}>
          <div className="modal-title">✨ AI 과제 만들기</div>

          <div className="form-group">
            <label className="form-label">과제 제목</label>
            <input className="form-input" placeholder="예) 5월 단어 암기 과제" value={title} onChange={e => setTitle(e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label">단원/월</label>
            <input className="form-input" placeholder="예) 5월, Unit 4, 동물 단원" value={month} onChange={e => setMonth(e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label">과제 낼 반 선택</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {classes.map(c => (
                <span key={c.id} className={`class-chip ${selectedClasses.includes(c.id) ? "chip-active" : ""}`} onClick={() => toggleClass(c.id)}>
                  {c.emoji} {c.name}
                </span>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">단어 추가</label>
            <div className="word-input-row">
              <input className="form-input" placeholder="영어 (예: apple)" value={wordEn}
                onChange={e => setWordEn(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addWord()}
                style={{ flex: 2 }} />
              <input className="form-input" placeholder="한글 (예: 사과)" value={wordKo}
                onChange={e => setWordKo(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addWord()}
                style={{ flex: 2 }} />
              <input className="form-input" placeholder="이모지 (선택)" value={wordEmoji}
                onChange={e => setWordEmoji(e.target.value)}
                style={{ flex: 1, maxWidth: 80 }} />
              <button className="btn btn-primary btn-sm" onClick={addWord} style={{ whiteSpace: "nowrap" }}>+ 추가</button>
            </div>
            {words.length > 0 && (
              <div style={{ padding: "10px 0", minHeight: 40 }}>
                {words.map(w => (
                  <span key={w.en} className="word-tag">
                    {w.emoji} {w.en} ({w.ko})
                    <button onClick={() => removeWord(w.en)}>×</button>
                  </span>
                ))}
              </div>
            )}
            {words.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600, padding: "6px 0" }}>단어를 입력하고 Enter 또는 추가 버튼을 눌러주세요</div>}
          </div>

          {words.length >= 2 && (
            <div style={{ background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: 12, padding: "12px 16px", fontSize: 13, color: "#0369a1", fontWeight: 600, marginBottom: 16 }}>
              🤖 AI가 자동으로 만들 문제 유형: 발음 듣고 맞히기 · 객관식 · 영단어 입력 · 한영 입력 (총 8문제)
            </div>
          )}

          {err && <div className="error-msg">⚠️ {err}</div>}
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={onClose}>취소</button>
            <button className="btn btn-primary" onClick={handleGenerate} disabled={generating || words.length < 2}>
              🤖 AI로 문제 생성하기
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function AssignmentResultModal({ assignment, classes, students, onClose }) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedResult, setSelectedResult] = useState(null);

  useEffect(() => {
    fetchAssignmentResults(assignment.id).then(r => { setResults(r); setLoading(false); });
  }, [assignment.id]);

  const targetStudents = students.filter(s => (assignment.class_ids || []).includes(s.class_id));
  const submitMap = Object.fromEntries(results.map(r => [r.student_id, r]));
  const submitted = results.length;
  const avgScore = results.length ? Math.round(results.reduce((a, r) => a + (r.score || 0), 0) / results.length) : 0;

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg" style={{ maxHeight: "90vh", overflowY: "auto" }}>
        <div className="modal-title">📊 {assignment.title} — 결과</div>
        <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
          {[
            { val: targetStudents.length, label: "대상 학생", color: "var(--blue)" },
            { val: submitted, label: "제출 완료", color: "var(--green)" },
            { val: `${avgScore}점`, label: "평균 점수", color: "var(--purple)" },
          ].map(s => (
            <div key={s.label} style={{ flex: 1, background: "#f8fafc", borderRadius: 12, padding: "14px 10px", textAlign: "center" }}>
              <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 26, fontWeight: 800, color: s.color }}>{s.val}</div>
              <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {loading ? <div className="full-loader"><div className="spinner" /></div> : (
          <table className="data-table">
            <thead><tr><th>학생</th><th>반</th><th>점수</th><th>상태</th><th></th></tr></thead>
            <tbody>
              {targetStudents.map(s => {
                const cls = classes.find(c => c.id === s.class_id);
                const res = submitMap[s.id];
                return (
                  <tr key={s.id}>
                    <td><span className="avatar">{s.avatar}</span><strong>{s.name}</strong></td>
                    <td><span className="badge badge-blue">{cls?.emoji} {cls?.name}</span></td>
                    <td>{res ? <ScoreBadge score={res.score} /> : <span className="badge badge-gray">미제출</span>}</td>
                    <td>{res ? (res.score >= 90 ? <span className="badge badge-green">🏆 우수</span> : res.score >= 70 ? <span className="badge badge-yellow">⭐ 양호</span> : <span className="badge badge-red">💪 도전</span>) : "-"}</td>
                    <td>{res && <button className="btn btn-ghost btn-sm" onClick={() => setSelectedResult({ student: s, result: res })}>오답노트 보기</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>닫기</button>
        </div>
      </div>

      {selectedResult && (
        <WrongNoteModal
          student={selectedResult.student}
          result={selectedResult.result}
          questions={assignment.questions || []}
          onClose={() => setSelectedResult(null)}
        />
      )}
    </div>
  );
}

function WrongNoteModal({ student, result, questions, onClose }) {
  const wrongNotes = result.wrong_notes || [];
  const correctCount = (result.answers || []).filter((a, i) => {
    const q = questions[i];
    return q && a.toLowerCase().trim() === q.answer.toLowerCase().trim();
  }).length;

  return (
    <div className="modal-overlay" style={{ zIndex: 250 }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg" style={{ maxHeight: "90vh", overflowY: "auto" }}>
        <div className="modal-title">{student.avatar} {student.name} — 오답노트</div>
        <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          <span className="badge badge-green" style={{ fontSize: 14, padding: "5px 14px" }}>✅ 맞힌 문제 {correctCount}개</span>
          <span className="badge badge-red" style={{ fontSize: 14, padding: "5px 14px" }}>❌ 틀린 문제 {wrongNotes.length}개</span>
          <ScoreBadge score={result.score} />
        </div>

        {wrongNotes.length === 0 ? (
          <div style={{ textAlign: "center", padding: "30px 0", fontSize: 18, fontWeight: 700, color: "var(--green-dark)" }}>🎉 모든 문제를 맞혔어요!</div>
        ) : (
          <>
            <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 10, color: "var(--red)" }}>❌ 틀린 문제</div>
            {wrongNotes.map((note, i) => (
              <div key={i} className="wrong-note-card">
                <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700, marginBottom: 6 }}>{note.type === "pronunciation" ? "발음" : note.type === "mc" ? "객관식" : note.type === "en_input" ? "영단어 쓰기" : "한영 쓰기"}</div>
                <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>{note.question}</div>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span style={{ fontSize: 13, color: "var(--red)", fontWeight: 700 }}>내 답: {note.studentAnswer || "(미입력)"}</span>
                  <span style={{ color: "var(--muted)" }}>→</span>
                  <span className="wn-correct">정답: {note.answer}</span>
                </div>
                {note.feedback && <div style={{ marginTop: 8, fontSize: 13, color: "#0369a1", fontWeight: 600, background: "#f0f9ff", padding: "6px 10px", borderRadius: 8 }}>💬 {note.feedback}</div>}
              </div>
            ))}
          </>
        )}
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  );
}


function ScoreBoard({ classes, students, scoreMap }) {
  const [filter, setFilter] = useState("all");
  const filtered = filter === "all" ? students : students.filter(s => s.class_id === filter);
  return (
    <div>
      <div className="section-head"><div className="section-title">📋 성적 현황</div></div>
      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        <span className={`class-chip ${filter === "all" ? "chip-active" : ""}`} onClick={() => setFilter("all")}>전체</span>
        {classes.map(c => <span key={c.id} className={`class-chip ${filter === c.id ? "chip-active" : ""}`} onClick={() => setFilter(c.id)}>{c.emoji} {c.name}</span>)}
      </div>
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data-table">
            <thead><tr><th>학생</th><th>반</th>{LESSONS.map(l => <th key={l.id}>{l.unit}</th>)}<th>평균</th></tr></thead>
            <tbody>
              {filtered.map(s => {
                const cls = classes.find(c => c.id === s.class_id);
                const vals = LESSONS.map(l => scoreMap[s.id]?.[l.id] ?? null);
                const valid = vals.filter(v => v != null);
                const avg = valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : null;
                return (
                  <tr key={s.id}>
                    <td><span className="avatar">{s.avatar}</span><strong>{s.name}</strong></td>
                    <td><span className="badge badge-blue">{cls?.emoji} {cls?.name}</span></td>
                    {vals.map((v, i) => <td key={i}><ScoreBadge score={v} /></td>)}
                    <td><ScoreBadge score={avg} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 14, marginTop: 20 }}>
        {LESSONS.map(l => {
          const unitScores = filtered.map(s => scoreMap[s.id]?.[l.id]).filter(v => v != null);
          const avg = unitScores.length ? Math.round(unitScores.reduce((a, b) => a + b, 0) / unitScores.length) : null;
          return (
            <div key={l.id} style={{ background: "white", borderRadius: 14, padding: 18, border: "1px solid var(--border)", boxShadow: "var(--shadow)" }}>
              <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>{l.title}</div>
              <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600, marginBottom: 10 }}>제출 {unitScores.length}/{filtered.length}명 · 평균 {avg ? `${avg}점` : "-"}</div>
              <div className="score-bar-track"><div className="score-bar-fill" style={{ width: avg ? `${avg}%` : "0%", background: avg ? scoreColor(avg) : "#e2e8f0" }} /></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// STUDENT APP
// ─────────────────────────────────────────────
function StudentApp({ user, onLogout }) {
  const [tab, setTab] = useState("learn");
  const [screen, setScreen] = useState("units");
  const [activeLesson, setActiveLesson] = useState(null);
  const [myScores, setMyScores] = useState({});
  const [loadingScores, setLoadingScores] = useState(true);
  const [assignments, setAssignments] = useState([]);
  const [assignmentResults, setAssignmentResults] = useState({});
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [assignmentScreen, setAssignmentScreen] = useState("list"); // list | quiz | result

  useEffect(() => {
    fetchMyScores(user.id).then(s => { setMyScores(s); setLoadingScores(false); });
    if (user.class_id) {
      fetchStudentAssignments(user.class_id).then(a => setAssignments(a));
    }
    fetchMyAssignmentResults(user.id).then(r => setAssignmentResults(r));
  }, [user.id, user.class_id]);

  async function handleFinish(lessonId, score) {
    await saveScore(user.id, lessonId, score);
    setMyScores(prev => ({ ...prev, [lessonId]: score }));
    setScreen("study");
  }

  const className = user.classes?.name ? `${user.classes.emoji} ${user.classes.name}` : "";

  return (
    <div className="app-shell">
      <style>{STYLES}</style>
      <header className="topbar topbar-s">
        <div className="topbar-logo">English<span>Stars</span> ⭐</div>
        <div className="topbar-right">
          <span className="topbar-user">{user.avatar} {user.name}</span>
          {className && <span className="badge badge-green" style={{ fontSize: 12 }}>{className}</span>}
          <button className="logout-btn" onClick={onLogout}>로그아웃</button>
        </div>
      </header>
      <nav className="nav-tabs">
        {[{ id: "learn", label: "📚 학습" }, { id: "assignments", label: "📝 과제" }, { id: "scores", label: "🏆 내 성적" }].map(t => (
          <button key={t.id} className={`nav-tab ${tab === t.id ? "active-s" : ""}`} onClick={() => { setTab(t.id); setScreen("units"); setAssignmentScreen("list"); }}>{t.label}
            {t.id === "assignments" && assignments.filter(a => !assignmentResults[a.id]).length > 0 && (
              <span style={{ background: "var(--red)", color: "white", borderRadius: "50%", width: 18, height: 18, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, marginLeft: 4 }}>
                {assignments.filter(a => !assignmentResults[a.id]).length}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="main page-enter">
        {loadingScores ? (
          <div className="full-loader"><div className="spinner" /><span>데이터 불러오는 중...</span></div>
        ) : tab === "learn" ? (
          <>
            {screen !== "units" && <button className="btn btn-ghost" style={{ marginBottom: 18 }} onClick={() => setScreen(screen === "quiz" ? "study" : "units")}>← 뒤로</button>}
            {screen === "units" && <StudentUnits lessons={LESSONS} myScores={myScores} onSelect={l => { setActiveLesson(l); setScreen("study"); }} />}
            {screen === "study" && activeLesson && <StudentStudy lesson={activeLesson} onStartQuiz={() => setScreen("quiz")} />}
            {screen === "quiz" && activeLesson && <StudentQuiz lesson={activeLesson} onFinish={score => handleFinish(activeLesson.id, score)} />}
          </>
        ) : tab === "assignments" ? (
          <>
            {assignmentScreen === "list" && (
              <StudentAssignmentList
                assignments={assignments}
                assignmentResults={assignmentResults}
                onStart={a => { setActiveAssignment(a); setAssignmentScreen("quiz"); }}
                onViewResult={a => { setActiveAssignment(a); setAssignmentScreen("result"); }}
              />
            )}
            {assignmentScreen === "quiz" && activeAssignment && (
              <StudentAssignmentQuiz
                assignment={activeAssignment}
                user={user}
                onFinish={result => {
                  setAssignmentResults(prev => ({ ...prev, [activeAssignment.id]: result }));
                  setAssignmentScreen("result");
                }}
                onBack={() => setAssignmentScreen("list")}
              />
            )}
            {assignmentScreen === "result" && activeAssignment && (
              <StudentAssignmentResult
                assignment={activeAssignment}
                result={assignmentResults[activeAssignment.id]}
                onBack={() => setAssignmentScreen("list")}
              />
            )}
          </>
        ) : (
          <StudentScores myScores={myScores} />
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// STUDENT ASSIGNMENT COMPONENTS
// ─────────────────────────────────────────────
function StudentAssignmentList({ assignments, assignmentResults, onStart, onViewResult }) {
  const pending = assignments.filter(a => !assignmentResults[a.id]);
  const done = assignments.filter(a => assignmentResults[a.id]);

  if (assignments.length === 0) {
    return (
      <div>
        <div className="section-head"><div className="section-title">📝 과제</div></div>
        <div className="card">
          <div className="empty-state" style={{ padding: 60 }}>
            <div className="ei">📝</div>
            <p>아직 선생님이 과제를 내지 않았어요.<br/>조금 기다려봐요! 😊</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="section-head"><div className="section-title">📝 과제</div></div>
      {pending.length > 0 && (
        <>
          <p style={{ color: "var(--red)", fontSize: 14, fontWeight: 700, marginBottom: 14 }}>🔔 미완료 과제 {pending.length}개</p>
          {pending.map(a => (
            <div key={a.id} className="assignment-card" onClick={() => onStart(a)} style={{ borderColor: "var(--orange)", background: "linear-gradient(135deg,#fff7ed,#ffedd5)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <span className="badge badge-yellow" style={{ marginBottom: 8 }}>{a.month}</span>
                  <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 18, fontWeight: 800, marginBottom: 4 }}>{a.title}</div>
                  <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600 }}>단어 {(a.words||[]).length}개 · 문제 {(a.questions||[]).length}문제</div>
                </div>
                <button className="btn btn-orange">시작하기 🚀</button>
              </div>
              <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 5 }}>
                {(a.words||[]).map(w => <span key={w.en} className="word-tag">{w.emoji} {w.en} ({w.ko})</span>)}
              </div>
            </div>
          ))}
        </>
      )}
      {done.length > 0 && (
        <>
          <p style={{ color: "var(--green-dark)", fontSize: 14, fontWeight: 700, margin: "18px 0 12px" }}>✅ 완료한 과제 {done.length}개</p>
          {done.map(a => {
            const res = assignmentResults[a.id];
            return (
              <div key={a.id} className="assignment-card done" onClick={() => onViewResult(a)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <span className="badge badge-green" style={{ marginBottom: 8 }}>{a.month}</span>
                    <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 18, fontWeight: 800, marginBottom: 4 }}>{a.title}</div>
                    <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600 }}>제출 완료 · {new Date(res?.submitted_at || "").toLocaleDateString("ko-KR")}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <ScoreBadge score={res?.score} />
                    <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600, marginTop: 4 }}>오답노트 보기</div>
                  </div>
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

function StudentAssignmentQuiz({ assignment, user, onFinish, onBack }) {
  const questions = assignment.questions || [];
  const [cur, setCur] = useState(0);
  const [answers, setAnswers] = useState(Array(questions.length).fill(""));
  const [sel, setSel] = useState(null);
  const [fillVal, setFillVal] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [scores, setScores] = useState([]);
  const [wrongNotes, setWrongNotes] = useState([]);

  const q = questions[cur];
  const total = questions.length;

  async function pickMC(opt) {
    if (result) return;
    setSel(opt);
    setLoading(true);
    const newAnswers = [...answers]; newAnswers[cur] = opt; setAnswers(newAnswers);
    const r = await gradeAssignmentAnswer(q, q.answer, opt);
    setResult(r); setLoading(false); setScores(p => [...p, r.score]);
    if (!r.correct) setWrongNotes(p => [...p, { type: q.type, question: q.question, answer: q.answer, studentAnswer: opt, feedback: r.feedback_ko }]);
  }

  async function submitFill() {
    if (!fillVal.trim() || result) return;
    setLoading(true);
    const newAnswers = [...answers]; newAnswers[cur] = fillVal.trim(); setAnswers(newAnswers);
    const r = await gradeAssignmentAnswer(q, q.answer, fillVal.trim());
    setResult(r); setLoading(false); setScores(p => [...p, r.score]);
    if (!r.correct) setWrongNotes(p => [...p, { type: q.type, question: q.question, answer: q.answer, studentAnswer: fillVal.trim(), feedback: r.feedback_ko }]);
  }

  async function next() {
    if (cur + 1 >= total) {
      const allScores = [...scores];
      const avg = Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length);
      const resultData = { score: avg, answers, wrong_notes: wrongNotes, submitted_at: new Date().toISOString() };
      await submitAssignmentResult({ assignmentId: assignment.id, studentId: user.id, answers, score: avg, wrongNotes });
      onFinish(resultData);
    } else {
      setCur(c => c + 1); setSel(null); setFillVal(""); setResult(null);
    }
  }

  const typeLabel = { mc: "📝 객관식", pronunciation: "🔊 발음", en_input: "✏️ 영단어 쓰기", ko_en: "🔤 한영 쓰기" };
  const typeBadgeClass = { mc: "q-mc", pronunciation: "q-pronunciation", en_input: "q-fill", ko_en: "q-ko-en" };

  return (
    <div>
      <button className="btn btn-ghost" style={{ marginBottom: 18 }} onClick={onBack}>← 뒤로</button>
      <div className="quiz-wrap">
        <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 18, fontWeight: 800, marginBottom: 10 }}>{assignment.title}</div>
        <div className="quiz-prog-bar"><div className="quiz-prog-fill" style={{ width: `${(cur / total) * 100}%` }} /></div>
        <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600, marginBottom: 18 }}>{cur + 1} / {total} 문제</div>
        <div className="quiz-box">
          <span className={`q-type-badge ${typeBadgeClass[q.type] || "q-mc"}`}>{typeLabel[q.type] || q.type}</span>
          {q.type === "pronunciation" && (
            <div style={{ textAlign: "center", marginBottom: 14 }}>
              <div style={{ fontSize: 32, fontWeight: 900, color: "var(--orange)", padding: "10px 20px", background: "var(--orange-light)", borderRadius: 12, display: "inline-block" }}>
                🔊 {q.word_en}
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6, fontWeight: 600 }}>({q.word_ko})</div>
            </div>
          )}
          <div className="q-text">{q.question}</div>
          {(q.type === "mc" || q.type === "pronunciation") ? (
            <div className="options-grid">
              {(q.options || []).map(opt => (
                <button key={opt} className={`opt-btn${result ? (opt === q.answer ? " correct" : (opt === sel ? " wrong" : "")) : ""}`}
                  onClick={() => pickMC(opt)} disabled={!!result || loading}>{opt}</button>
              ))}
            </div>
          ) : (
            <>
              <input className={`fill-inp${result ? (result.correct ? " correct" : " wrong") : ""}`}
                type="text" placeholder="영어로 입력하세요..." value={fillVal}
                onChange={e => setFillVal(e.target.value)}
                onKeyDown={e => e.key === "Enter" && submitFill()}
                disabled={!!result || loading} />
              {q.hint && <div className="fill-hint">힌트: {q.hint}</div>}
              {!result && <button className="submit-quiz-btn" onClick={submitFill} disabled={!fillVal.trim() || loading}>제출하기</button>}
            </>
          )}
          {loading && <div className="loading-row"><div className="spinner" /> AI 채점 중...</div>}
          {result && (
            <>
              <div className={`fb-box ${result.correct ? "fb-ok" : "fb-no"}`}>
                {result.correct ? "✅ " : "❌ "}{result.feedback_ko}
              </div>
              <button className="next-quiz-btn" onClick={next}>{cur + 1 >= total ? "결과 보기 🎯" : "다음 문제 →"}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StudentAssignmentResult({ assignment, result, onBack }) {
  if (!result) return null;
  const wrongNotes = result.wrong_notes || [];
  const correctCount = (assignment.questions || []).length - wrongNotes.length;
  const total = (assignment.questions || []).length;

  return (
    <div>
      <button className="btn btn-ghost" style={{ marginBottom: 18 }} onClick={onBack}>← 과제 목록으로</button>
      <div style={{ textAlign: "center", padding: "24px 0 32px" }}>
        <div style={{ fontSize: 52, marginBottom: 10 }}>{result.score >= 90 ? "🏆" : result.score >= 70 ? "⭐" : "💪"}</div>
        <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 28, fontWeight: 900, marginBottom: 6 }}>{assignment.title}</div>
        <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 52, fontWeight: 900, color: scoreColor(result.score) }}>{result.score}점</div>
        <div style={{ fontSize: 15, color: "var(--muted)", fontWeight: 600, marginTop: 6 }}>맞힌 문제: {correctCount}/{total}개</div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: "repeat(3,1fr)", maxWidth: 440, margin: "0 auto 28px" }}>
        {[
          { val: `${correctCount}개`, label: "맞힌 문제", color: "var(--green)" },
          { val: `${wrongNotes.length}개`, label: "틀린 문제", color: "var(--red)" },
          { val: `${result.score}점`, label: "점수", color: scoreColor(result.score) },
        ].map(s => <div key={s.label} className="stat-card"><div className="stat-val" style={{ color: s.color }}>{s.val}</div><div className="stat-label">{s.label}</div></div>)}
      </div>

      {wrongNotes.length > 0 && (
        <div>
          <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 20, fontWeight: 800, marginBottom: 14, color: "var(--red)" }}>📖 오답노트</div>
          {wrongNotes.map((note, i) => (
            <div key={i} className="wrong-note-card">
              <div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, marginBottom: 4 }}>
                {{ mc: "객관식", pronunciation: "발음", en_input: "영단어 쓰기", ko_en: "한영 쓰기" }[note.type] || note.type}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>{note.question}</div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ background: "var(--red-light)", color: "var(--red)", padding: "3px 10px", borderRadius: 8, fontSize: 14, fontWeight: 700 }}>내 답: {note.studentAnswer || "(미입력)"}</span>
                <span>→</span>
                <span style={{ background: "var(--green-light)", color: "var(--green-dark)", padding: "3px 10px", borderRadius: 8, fontSize: 14, fontWeight: 700 }}>정답: {note.answer}</span>
              </div>
              {note.feedback && <div style={{ marginTop: 8, fontSize: 13, color: "#0369a1", fontWeight: 600, background: "#f0f9ff", padding: "6px 10px", borderRadius: 8 }}>💬 {note.feedback}</div>}
              <div style={{ marginTop: 10, padding: "8px 12px", background: "#f8fafc", borderRadius: 8, fontSize: 13, fontWeight: 700, color: "#1e293b" }}>
                💡 암기 포인트: <span style={{ color: "var(--green-dark)" }}>{note.answer}</span> = {(assignment.words || []).find(w => w.en === note.answer)?.ko || ""}
                {(assignment.words || []).find(w => w.en === note.answer)?.emoji || ""}
              </div>
            </div>
          ))}
        </div>
      )}

      {wrongNotes.length === 0 && (
        <div style={{ textAlign: "center", padding: "20px", background: "var(--green-light)", borderRadius: 16, fontSize: 18, fontWeight: 800, color: "var(--green-dark)" }}>
          🎉 완벽해요! 모든 문제를 맞혔어요!
        </div>
      )}
    </div>
  );
}

function StudentUnits({ lessons, myScores, onSelect }) {
  return (
    <div>
      <div className="section-head"><div className="section-title">📚 오늘의 학습</div></div>
      <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 20, fontWeight: 600 }}>공부할 단원을 선택해봐요! 🌟</p>
      <div className="units-grid">
        {lessons.map(l => {
          const score = myScores[l.id];
          return (
            <div key={l.id} className="unit-card" onClick={() => onSelect(l)}>
              <span className="badge badge-blue" style={{ marginBottom: 8 }}>{l.unit}</span>
              {score != null && <span className="badge badge-green" style={{ marginLeft: 6, marginBottom: 8 }}>✓ {score}점</span>}
              <div style={{ fontFamily: "'Baloo 2',cursive", fontSize: 22, fontWeight: 700, margin: "6px 0 10px" }}>{l.title}</div>
              <div style={{ fontSize: 13, color: "var(--muted)", display: "flex", gap: 12, fontWeight: 600 }}>
                <span>단어 {l.words.length}개</span><span>퀴즈 {l.quizzes.length}문제</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StudentStudy({ lesson, onStartQuiz }) {
  return (
    <div>
      <div className="section-head">
        <div className="section-title">{lesson.title} — 단어 학습</div>
        <button className="btn btn-orange" onClick={onStartQuiz}>퀴즈 시작 🚀</button>
      </div>
      <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 20, fontWeight: 600 }}>카드를 눌러서 단어를 익혀봐요!</p>
      <div className="word-grid">
        {lesson.words.map(w => (
          <div key={w.en} className="word-card">
            <div style={{ fontSize: 36, marginBottom: 8 }}>{w.emoji}</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#065f46" }}>{w.en}</div>
            <div style={{ fontSize: 13, color: "#6b7280", marginTop: 3 }}>{w.ko}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StudentQuiz({ lesson, onFinish }) {
  const [cur, setCur] = useState(0); const [sel, setSel] = useState(null);
  const [fillVal, setFillVal] = useState(""); const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false); const [scores, setScores] = useState([]);
  const q = lesson.quizzes[cur]; const total = lesson.quizzes.length;

  async function pickMC(opt) {
    if (result) return; setSel(opt); setLoading(true);
    const r = await gradeWithAI(q.question, q.answer, opt);
    setResult(r); setLoading(false); setScores(p => [...p, r.score]);
  }
  async function submitFill() {
    if (!fillVal.trim() || result) return; setLoading(true);
    const r = await gradeWithAI(q.question, q.answer, fillVal.trim());
    setResult(r); setLoading(false); setScores(p => [...p, r.score]);
  }
  function next() {
    if (cur + 1 >= total) { const avg = Math.round([...scores].reduce((a, b) => a + b, 0) / scores.length); onFinish(avg); }
    else { setCur(c => c + 1); setSel(null); setFillVal(""); setResult(null); }
  }

  return (
    <div className="quiz-wrap">
      <div className="quiz-prog-bar"><div className="quiz-prog-fill" style={{ width: `${(cur / total) * 100}%` }} /></div>
      <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600, marginBottom: 18 }}>{cur + 1} / {total} 문제</div>
      <div className="quiz-box">
        <span className={`q-type-badge ${q.type === "mc" ? "q-mc" : "q-fill"}`}>{q.type === "mc" ? "📝 선택형" : "✏️ 쓰기"}</span>
        <div className="q-text">{q.question}</div>
        {q.type === "mc" ? (
          <div className="options-grid">
            {q.options.map(opt => (
              <button key={opt} className={`opt-btn${result ? (opt === q.answer ? " correct" : (opt === sel ? " wrong" : "")) : ""}`} onClick={() => pickMC(opt)} disabled={!!result || loading}>{opt}</button>
            ))}
          </div>
        ) : (
          <>
            <input className={`fill-inp${result ? (result.correct ? " correct" : " wrong") : ""}`} type="text" placeholder="영어로 입력하세요..." value={fillVal} onChange={e => setFillVal(e.target.value)} onKeyDown={e => e.key === "Enter" && submitFill()} disabled={!!result || loading} />
            <div className="fill-hint">힌트: {q.hint}</div>
            {!result && <button className="submit-quiz-btn" onClick={submitFill} disabled={!fillVal.trim() || loading}>제출하기</button>}
          </>
        )}
        {loading && <div className="loading-row"><div className="spinner" /> AI 채점 중...</div>}
        {result && (
          <>
            <div className={`fb-box ${result.correct ? "fb-ok" : "fb-no"}`}>{result.correct ? "✅ " : "❌ "}{result.feedback_ko}</div>
            <button className="next-quiz-btn" onClick={next}>{cur + 1 >= total ? "결과 보기 🎯" : "다음 문제 →"}</button>
          </>
        )}
      </div>
    </div>
  );
}

function StudentScores({ myScores }) {
  const attempted = LESSONS.filter(l => myScores[l.id] != null);
  const allVals = attempted.map(l => myScores[l.id]);
  const avg = allVals.length ? Math.round(allVals.reduce((a, b) => a + b, 0) / allVals.length) : 0;
  return (
    <div>
      <div className="section-head"><div className="section-title">🏆 내 성적</div></div>
      <div className="stats-grid" style={{ gridTemplateColumns: "repeat(3,1fr)", maxWidth: 500 }}>
        {[
          { val: attempted.length, label: "완료한 단원", color: "var(--blue)" },
          { val: `${avg}점`, label: "평균 점수", color: "var(--green)" },
          { val: allVals.filter(v => v >= 90).length, label: "90점 이상", color: "var(--purple)" },
        ].map(s => <div key={s.label} className="stat-card"><div className="stat-val" style={{ color: s.color }}>{s.val}</div><div className="stat-label">{s.label}</div></div>)}
      </div>
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data-table">
            <thead><tr><th>단원</th><th>점수</th><th>상태</th></tr></thead>
            <tbody>
              {LESSONS.map(l => {
                const score = myScores[l.id] ?? null;
                return (
                  <tr key={l.id}>
                    <td><strong>{l.title}</strong></td>
                    <td><ScoreBadge score={score} />{score != null && <div className="score-bar-track" style={{ marginTop: 6, width: 120 }}><div className="score-bar-fill" style={{ width: `${score}%`, background: scoreColor(score) }} /></div>}</td>
                    <td>{score == null ? <span className="badge badge-gray">미완료</span> : score >= 90 ? <span className="badge badge-green">🏆 우수</span> : score >= 70 ? <span className="badge badge-yellow">⭐ 양호</span> : <span className="badge badge-red">💪 도전</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// ROOT
// ─────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("landing");
  const [session, setSession] = useState(null);

  if (session?.role === "teacher") return <TeacherApp user={session} onLogout={() => { setSession(null); setPage("landing"); }} />;
  if (session?.role === "student") return <StudentApp user={session} onLogout={() => { setSession(null); setPage("landing"); }} />;
  if (page === "login-teacher") return <LoginPage role="teacher" onLogin={u => setSession(u)} onBack={() => setPage("landing")} />;
  if (page === "login-student") return <LoginPage role="student" onLogin={u => setSession(u)} onBack={() => setPage("landing")} />;
  return <LandingPage onSelect={role => setPage(`login-${role}`)} />;
}
