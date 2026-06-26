"use client";
import React, { useState } from 'react';
import axios from 'axios';
import { Search, Bot } from 'lucide-react';

export default function SearchPage() {
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [answer, setAnswer] = useState('');
    const [sources, setSources] = useState<any[]>([]);

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!query.trim()) return;

        setLoading(true);
        setAnswer('');
        setSources([]);

        try {
            const res = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/search`, {
                query: query,
                k: 3
            });

            setAnswer(res.data.answer);
            setSources(res.data.sources || []);
        } catch (error) {
            console.error(error);
            setAnswer("Sorry, I encountered an error while searching.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            <h1 className="text-3xl font-bold text-gray-900">Semantic Search</h1>

            <form onSubmit={handleSearch} className="relative">
                <div className="flex">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Ask a question from your notes..."
                        className="block w-full rounded-l-md border-gray-300 border shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-4"
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-r-md text-white bg-indigo-600 hover:bg-indigo-700"
                    >
                        {loading ? 'Thinking...' : <Search className="h-5 w-5" />}
                    </button>
                </div>
            </form>

            {answer && (
                <div className="bg-white shadow sm:rounded-lg p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-start space-x-4">
                        <div className="flex-shrink-0">
                            <Bot className="h-8 w-8 text-indigo-600" />
                        </div>
                        <div className="flex-1">
                            <h3 className="text-lg font-medium text-gray-900 mb-2">AI Answer</h3>
                            <p className="text-gray-600 leading-relaxed whitespace-pre-line">{answer}</p>

                            {sources.length > 0 && (
                                <div className="mt-6 pt-4 border-t border-gray-100">
                                    <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Sources</h4>
                                    <ul className="space-y-1">
                                        {sources.map((src, idx) => (
                                            <li key={idx} className="text-xs text-gray-500 bg-gray-50 p-2 rounded">
                                                Note ID: {src.note_id}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
