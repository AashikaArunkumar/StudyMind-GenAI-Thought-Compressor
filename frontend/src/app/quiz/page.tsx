"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { Play, RotateCcw, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';

export default function QuizPage() {
    const router = useRouter();
    const [noteId, setNoteId] = useState('');
    const [quiz, setQuiz] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [answers, setAnswers] = useState<Record<number, string>>({});
    const [score, setScore] = useState<number | null>(null);
    const [focusAreas, setFocusAreas] = useState<string[]>([]);

    const generateQuiz = async () => {
        if (!noteId) return alert("Please enter a Note ID");
        setLoading(true);
        setQuiz(null);
        setAnswers({});
        setScore(null);
        try {
            const res = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/quiz/generate`, {
                note_ids: [noteId],
                difficulty: "Medium"
            });
            setQuiz(res.data);
        } catch (e) {
            alert("Error generating quiz");
        } finally {
            setLoading(false);
        }
    };

    const submitQuiz = async () => {
        if (!quiz || !quiz.quiz_data || !quiz.quiz_data.questions) return;

        const questions = quiz.quiz_data.questions;
        let calculatedScore = 0;
        const weakAreas: string[] = [];

        questions.forEach((q: any, index: number) => {
            if (answers[index] === q.correct_answer) {
                calculatedScore++;
            } else {
                if (q.focus_area) {
                    weakAreas.push(q.focus_area);
                }
            }
        });

        setScore(calculatedScore);
        setFocusAreas([...new Set(weakAreas)]); // Unique areas only

        // Save result
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/quiz/submit`, {
                user_id: "test_user", // TODO: dynamic user
                quiz_id: quiz.quiz_id,
                score: calculatedScore,
                total: questions.length,
                topic: quiz.quiz_data?.topic || "General"
            });
            // alert(`Quiz Submitted! Score: ${calculatedScore}/${questions.length}`);
        } catch (e) {
            console.error("Error submitting quiz", e);
            alert("Error saving result, but you scored: " + calculatedScore);
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto">
            <div className="mb-10">
                <h1 className="text-3xl font-serif font-bold text-white mb-2 flex items-center">
                    <span className="text-primary mr-2">🧠</span> Adaptive Quizzes
                </h1>
                <p className="text-gray-400">Test your knowledge and identify areas for improvement.</p>
            </div>

            <div className="bg-[#111827] border border-[#1f2937] rounded-xl p-8 max-w-2xl mx-auto shadow-2xl">
                <h2 className="text-xl font-bold text-white mb-6 border-b border-gray-700 pb-4">Start a New Quiz</h2>

                {!quiz ? (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-2">Note ID</label>
                                <input
                                    type="text"
                                    value={noteId}
                                    onChange={(e) => setNoteId(e.target.value)}
                                    placeholder="Paste ID"
                                    className="w-full bg-[#1f2937] border border-gray-700 rounded-lg p-3 text-white focus:ring-primary focus:border-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-2">Difficulty</label>
                                <select className="w-full bg-[#1f2937] border border-gray-700 rounded-lg p-3 text-white">
                                    <option>Medium</option>
                                    <option>Hard</option>
                                    <option>Easy</option>
                                </select>
                            </div>
                        </div>

                        <div className="bg-[#1f2937]/50 rounded-lg p-4 flex justify-between text-sm text-gray-400">
                            <span>Questions: <span className="text-white font-bold">3</span></span>
                            <span>Estimated time: <span className="text-white font-bold">5 mins</span></span>
                        </div>

                        <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={generateQuiz}
                            disabled={loading}
                            className="cursor-pointer w-full bg-primary hover:bg-primary-hover text-black font-bold py-4 rounded-lg flex items-center justify-center transition-all shadow-lg shadow-primary/20"
                        >
                            {loading ? "Generating..." : <><Play className="w-5 h-5 mr-2 fill-current" /> Start Quiz</>}
                        </motion.button>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {quiz.quiz_data && quiz.quiz_data.questions && Array.isArray(quiz.quiz_data.questions) && quiz.quiz_data.questions.length > 0 ? (
                            <>
                                {quiz.quiz_data.questions.map((q: any, i: number) => (
                                    <div key={i} className="bg-[#1f2937] p-4 rounded-lg">
                                        <h3 className="text-white font-medium mb-3">{i + 1}. {q.question}</h3>
                                        <div className="space-y-2">
                                            {q.options.map((opt: string) => {
                                                const isSubmitted = score !== null;
                                                const isSelected = answers[i] === opt;
                                                const isCorrect = opt === q.correct_answer;

                                                let classes = "border-gray-700 text-gray-400 hover:bg-gray-700";

                                                if (isSubmitted) {
                                                    if (isCorrect) {
                                                        classes = "border-green-500 bg-green-500/20 text-green-400 font-medium";
                                                    } else if (isSelected) {
                                                        classes = "border-red-500 bg-red-500/20 text-red-400";
                                                    } else {
                                                        classes = "border-gray-800 text-gray-600 opacity-50";
                                                    }
                                                } else if (isSelected) {
                                                    classes = "border-primary bg-primary/10 text-primary";
                                                }

                                                return (
                                                    <motion.div
                                                        whileHover={!isSubmitted ? { scale: 1.01, x: 5 } : {}}
                                                        whileTap={!isSubmitted ? { scale: 0.99 } : {}}
                                                        key={opt}
                                                        onClick={() => !isSubmitted && setAnswers({ ...answers, [i]: opt })}
                                                        className={`p-3 rounded border cursor-pointer transition-colors ${classes}`}
                                                    >
                                                        {opt}
                                                    </motion.div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                                <motion.button
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={submitQuiz}
                                    className="cursor-pointer w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded font-bold transition-colors shadow-lg shadow-green-500/20"
                                >
                                    Submit
                                </motion.button>
                                {score !== null && (
                                    <div className={`mt-6 p-6 rounded-xl text-center border ${(score / quiz.quiz_data.questions.length) >= 0.8 ? 'bg-green-900/40 border-green-500' :
                                            (score / quiz.quiz_data.questions.length) < 0.6 ? 'bg-red-900/30 border-red-500' : 'bg-yellow-900/30 border-yellow-500'
                                        }`}>
                                        <h3 className={`text-2xl font-bold mb-2 ${(score / quiz.quiz_data.questions.length) >= 0.8 ? 'text-green-400' :
                                                (score / quiz.quiz_data.questions.length) < 0.6 ? 'text-red-400' : 'text-yellow-400'
                                            }`}>
                                            Score: {Math.round((score / quiz.quiz_data.questions.length) * 100)}% ({score}/{quiz.quiz_data.questions.length})
                                        </h3>

                                        <p className="text-gray-400 mb-6 text-sm font-medium">
                                            {(score / quiz.quiz_data.questions.length) >= 0.8 ? "Excellent work! You've mastered this topic." :
                                                (score / quiz.quiz_data.questions.length) < 0.6 ? "Don't worry, just needs a bit more review." : "Good effort! Keep practicing."}
                                        </p>

                                        <div className="flex justify-center gap-4">
                                            <button
                                                onClick={() => { setScore(null); setAnswers({}); }}
                                                className="bg-gray-700 hover:bg-gray-600 text-white px-5 py-2.5 rounded-lg font-medium transition flex items-center gap-2"
                                            >
                                                <RotateCcw className="w-4 h-4" /> Try Again
                                            </button>

                                            {(score / quiz.quiz_data.questions.length) < 0.8 && (
                                                <button
                                                    onClick={() => router.push('/planner')}
                                                    className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2.5 rounded-lg font-medium transition flex items-center gap-2"
                                                >
                                                    <BookOpen className="w-4 h-4" /> Review Weak Concepts
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="text-center py-10">
                                <p className="text-orange-400 mb-4 font-bold">Oops! The AI couldn't generate structured questions.</p>
                                <p className="text-gray-400 text-sm mb-6">This happens sometimes with small local models if the content is complex or the format isn't perfect.</p>

                                {quiz.quiz_data?.raw_output && (
                                    <div className="text-left mb-6">
                                        <p className="text-xs text-gray-500 mb-1">Raw Output (Debug):</p>
                                        <pre className="text-[10px] bg-black/50 p-2 rounded text-gray-400 overflow-auto max-h-32 whitespace-pre-wrap">
                                            {quiz.quiz_data.raw_output}
                                        </pre>
                                    </div>
                                )}

                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => setQuiz(null)}
                                    className="cursor-pointer px-6 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
                                >
                                    Try Again
                                </motion.button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className="mt-8 max-w-2xl mx-auto border border-[#1f2937] bg-[#111827]/50 rounded-xl p-6">
                <h3 className="text-primary font-bold mb-2 flex items-center"><span className="mr-2">✨</span> Suggested Focus Areas</h3>
                <p className="text-gray-500 text-sm mb-4">Based on your performance, consider focusing on:</p>
                <div className="flex gap-2 flex-wrap">
                    {focusAreas.length > 0 ? (
                        focusAreas.map((area, i) => (
                            <span key={i} className="bg-red-500/20 text-red-400 px-3 py-1 rounded text-xs border border-red-500/20">{area}</span>
                        ))
                    ) : (
                        <span className="text-gray-600 text-sm italic">Complete a quiz to see suggestions</span>
                    )}
                </div>
            </div>

        </div>
    );
}
