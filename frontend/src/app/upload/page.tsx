"use client";
import React, { useState, useRef } from 'react';
import axios from 'axios';
import { Upload as UploadIcon, FileText, Loader, Plus, Search, Filter, X, Hash, ArrowRight, Trash2, CheckCircle } from 'lucide-react';

import { motion, AnimatePresence } from 'framer-motion';
import copy from 'copy-to-clipboard';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function NotesContent() {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [showToast, setShowToast] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [status, setStatus] = useState<'idle' | 'uploading' | 'compressing' | 'success' | 'error'>('idle');
    const [message, setMessage] = useState('');
    const [result, setResult] = useState<any>(null);
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [notes, setNotes] = useState([]);
    const [selectedNote, setSelectedNote] = useState<any>(null);
    const [noteToDelete, setNoteToDelete] = useState<any>(null);
    const [activeTab, setActiveTab] = useState('Study Notes');

    const handleCopyId = async (id: string) => {
        if (!id) return;

        // Insecure contexts (like local IP http://10.12.x.x) block the modern Clipboard API completely.
        // The most foolproof way to copy in these strict environments is using document.execCommand 
        // on a real input element already rendered in the DOM.
        const copyUsingDOM = () => {
            const input = document.getElementById('hidden-copy-input') as HTMLInputElement;
            if (input) {
                // Focus and select the text
                input.focus();
                input.select();
                input.setSelectionRange(0, 99999); // For mobile devices

                try {
                    const success = document.execCommand('copy');
                    if (success) {
                        setShowToast(true);
                        setTimeout(() => setShowToast(false), 2000);
                        return true;
                    }
                } catch (err) {
                    console.error('DOM execCommand failed', err);
                }
            }
            return false;
        };

        // Modern approach
        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(id);
                setShowToast(true);
                setTimeout(() => setShowToast(false), 2000);
            } catch (err) {
                console.warn("Modern copy failed, trying DOM fallback...");
                if (!copyUsingDOM()) {
                    alert("Copy failed. Please copy manually: " + id);
                }
            }
        } else {
            // Force DOM fallback for insecure IPs
            if (!copyUsingDOM()) {
                alert("Your browser blocked clipboard access. Please select and copy this ID manually: " + id);
            }
        }
    };

    const handleDeleteNote = async () => {
        if (!noteToDelete) return;
        try {
            await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/notes/${noteToDelete.id}`);
            fetchNotes();
            setNoteToDelete(null);
        } catch (err) {
            console.error("Failed to delete note", err);
            alert("Failed to delete note");
        }
    };

    // Filter States
    const searchParams = useSearchParams();
    const [filterSubject, setFilterSubject] = useState('All Subjects');
    const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
    const [showSubjectDropdown, setShowSubjectDropdown] = useState(false);

    const fetchNotes = async () => {
        try {
            const userId = 'test_user';
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/notes/${userId}`);
            // backend returns { status: "success", notes: [...] } - we need to handle this structure?
            // Checking the python code: return {"status": "success", "notes": notes}
            // But previous frontend code: setNotes(res.data);
            // This suggests previous backend might have returned a list directly or the frontend was broken.
            // Let's assume we need to extract .notes or check response.
            // Actually, in endpoints.py: return {"status": "success", "notes": notes}
            // So res.data will be the dict. res.data.notes is the array.
            setNotes(res.data.notes || []);
        } catch (err) {
            console.error("Failed to fetch notes", err);
            // Fallback for demonstration if network is blocked
            setNotes([]);
            alert("Warning: Could not connect to the database to fetch your notes. Your network might be blocking the connection.");
        }
    };

    React.useEffect(() => {
        fetchNotes();
        // Close dropdowns when clicking outside could be added here, 
        // but for simplicity we rely on toggle.
    }, []);

    // Derived lists for dropdowns
    const uniqueSubjects = ['All Subjects', ...Array.from(new Set(notes.map((n: any) => n.subject || 'General')))];

    const filteredNotes = notes.filter((note: any) => {
        const matchSubject = filterSubject === 'All Subjects' || (note.subject || 'General') === filterSubject;

        const searchLower = searchTerm.toLowerCase();
        const matchSearch = searchTerm === '' ||
            (note.title && typeof note.title === 'string' && note.title.toLowerCase().includes(searchLower)) ||
            (note.subject && typeof note.subject === 'string' && note.subject.toLowerCase().includes(searchLower)) ||
            (note.summary && typeof note.summary === 'string' && note.summary.toLowerCase().includes(searchLower)) ||
            (note.tags && Array.isArray(note.tags) && note.tags.some((t: any) => t && typeof t === 'string' && t.toLowerCase().includes(searchLower)));

        return matchSubject && matchSearch;
    });

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!file) return;

        setStatus('uploading');
        setMessage('Uploading PDF...');

        const formData = new FormData();
        formData.append('file', file);
        formData.append('user_id', 'test_user');

        try {
            const uploadRes = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/upload`, formData);
            const { note_id } = uploadRes.data;

            setStatus('compressing');
            setMessage('Analyzing content...');

            const compressRes = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/compress`, {
                raw_note_id: note_id,
                user_id: 'test_user'
            });

            setResult(compressRes.data);
            setStatus('success');
            setMessage('Note Created Successfully!');

            // Auto-trigger embedding
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/embed`, {
                compressed_note_id: compressRes.data.compressed_note_id,
                text: compressRes.data.preview,
                user_id: 'test_user'
            });

            // Refresh notes list
            fetchNotes();

        } catch (error: any) {
            console.error(error);
            setStatus('error');
            setMessage('Error: ' + (error.response?.data?.detail || error.message));
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto" onClick={() => {
            // Simple click-away to close dropdowns if open, carefully check target if needed
            // For now, let's just use the toggle buttons.
        }}>
            {/* Header */}
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-white mb-2 flex items-center">
                        <span className="text-primary mr-2">📖</span> My Notes
                    </h1>
                    <p className="text-gray-400 text-sm">{filteredNotes.length} notes found</p>
                </div>
                <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setIsUploadOpen(!isUploadOpen)}
                    className="cursor-pointer flex items-center bg-primary hover:bg-primary-hover text-black font-bold py-2 px-4 rounded-lg transition-colors shadow-lg shadow-primary/20"
                >
                    <Plus className="w-4 h-4 mr-2" /> Add Note
                </motion.button>
            </div>

            {/* Filters */}
            <div className="flex gap-4 mb-8 z-20 relative">
                <div className="flex-1 relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search className="h-4 w-4 text-gray-500" />
                    </div>
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="bg-[#1f2937] border border-gray-700 text-gray-300 text-sm rounded-lg focus:ring-primary focus:border-primary block w-full pl-10 p-2.5"
                        placeholder="Search notes, tags, or content..."
                    />
                </div>

                {/* Subject Dropdown */}
                <div className="relative">
                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={(e) => { e.stopPropagation(); setShowSubjectDropdown(!showSubjectDropdown); }}
                        className="cursor-pointer bg-[#1f2937] border border-gray-700 text-gray-300 px-4 py-2 rounded-lg text-sm font-medium hover:text-white flex items-center min-w-[140px] justify-between shadow-lg shadow-black/20"
                    >
                        {filterSubject} ▾
                    </motion.button>
                    {showSubjectDropdown && (
                        <div className="absolute top-full right-0 mt-2 w-48 bg-[#1f2937] border border-gray-700 rounded-lg shadow-xl z-30 overflow-hidden">
                            {uniqueSubjects.map((sub: any) => (
                                <motion.div
                                    whileHover={{ x: 4, backgroundColor: "rgba(55, 65, 81, 0.5)" }}
                                    whileTap={{ scale: 0.98 }}
                                    key={sub}
                                    onClick={() => { setFilterSubject(sub); setShowSubjectDropdown(false); }}
                                    className={`px-4 py-2 text-sm text-gray-300 cursor-pointer ${filterSubject === sub ? 'bg-gray-800 text-primary' : ''}`}
                                >
                                    {sub}
                                </motion.div>
                            ))}
                        </div>
                    )}
                </div>
            </div>


            {/* Upload Area (Toggleable) */}
            {
                isUploadOpen && (
                    <div className="mb-8 p-6 bg-[#111827] border border-dashed border-gray-700 rounded-xl animate-in fade-in slide-in-from-top-2">
                        <h3 className="text-lg font-bold text-white mb-4">Upload New Material</h3>
                        {status === 'success' ? (
                            <div className="flex justify-end">
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => {
                                        setStatus('idle');
                                        setFile(null);
                                        setMessage('');
                                        if (fileInputRef.current) fileInputRef.current.value = '';
                                    }}
                                    className="cursor-pointer bg-[#1f2937] border border-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
                                >
                                    Upload Another
                                </motion.button>
                            </div>
                        ) : (
                            <div className="flex gap-4 items-center">
                                <div className="flex items-center gap-4 w-full">
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        onChange={handleFileChange}
                                        className="hidden"
                                        accept=".pdf, .png, .jpg, .jpeg, .webp"
                                    />
                                    <motion.button
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={() => fileInputRef.current?.click()}
                                        className="cursor-pointer bg-[#f59e0b] hover:bg-[#d97706] text-black font-bold py-2 px-4 rounded-full text-sm transition-colors shadow-lg shadow-[#f59e0b]/20 whitespace-nowrap"
                                    >
                                        Choose File
                                    </motion.button>
                                    <span className="text-sm text-gray-400 truncate">
                                        {file ? file.name : "No file chosen"}
                                    </span>
                                </div>
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={handleUpload}
                                    disabled={status === 'uploading' || status === 'compressing'}
                                    className="cursor-pointer bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium disabled:opacity-50 shadow-lg shadow-green-500/20"
                                >
                                    {status === 'uploading' || status === 'compressing' ? <Loader className="w-5 h-5 animate-spin" /> : 'Process'}
                                </motion.button>
                            </div>
                        )}
                        {status === 'success' && (
                            <div className="mt-4 p-4 bg-green-500/10 border border-green-500/20 text-green-400 rounded-lg">
                                {message}
                            </div>
                        )}
                        {status === 'error' && (
                            <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg">
                                {message}
                            </div>
                        )}
                    </div>
                )
            }

            {/* Notes Grid (Mocked + Live) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                {/* Real Data Rendering */}
                {filteredNotes.map((note: any) => (
                    <div
                        key={note.id}
                        className="bg-[#111827] rounded-xl p-6 border-l-4 border-primary hover:shadow-lg hover:shadow-primary/10 transition-all border-y border-r border-[#1f2937]  group relative"
                    >
                        {/* Delete Button */}
                        <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={(e) => {
                                e.stopPropagation();
                                setNoteToDelete(note);
                            }}
                            className="cursor-pointer absolute bottom-4 right-4 text-gray-600 hover:text-red-500 transition-colors z-10 p-1 opacity-0 group-hover:opacity-100"
                        >
                            <Trash2 className="w-4 h-4" />
                        </motion.button>

                        <div onClick={() => setSelectedNote(note)} className="cursor-pointer">
                            <div className="flex justify-between items-start mb-3 pr-8">
                                <h3 className="font-bold text-lg text-white group-hover:text-primary transition-colors">{note.title || "Untitled Note"}</h3>
                            </div>
                            <span className="text-xs border border-gray-600 px-2 py-0.5 rounded-full text-gray-300 inline-block mb-3">{note.subject || "General"}</span>
                            <p className="text-sm text-gray-400 mb-4 line-clamp-3">
                                {note.summary || "No content available."}
                            </p>
                            <div className="flex justify-between items-center text-xs text-gray-500">
                                <span>{note.date}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Note Detail Modal */}
            {
                selectedNote && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-[#111827] border border-gray-700 rounded-xl w-full max-w-2xl shadow-2xl max-h-[85vh] overflow-y-auto animate-in fade-in zoom-in duration-200">
                            {/* Modal Components */}
                            <div className="p-6">
                                <input type="text" id="hidden-copy-input" value={selectedNote.id} readOnly className="absolute opacity-0 pointer-events-none fixed -left-[9999px] -top-[9999px]" tabIndex={-1} aria-hidden="true" />
                                <div className="flex justify-between items-start gap-4 mb-4">
                                    <h2 className="text-2xl font-serif font-bold text-white leading-tight">{selectedNote.title || "Untitled Note"}</h2>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <motion.button
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                            onClick={() => handleCopyId(selectedNote.id)}
                                            className="cursor-pointer text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-full border border-gray-600 transition-colors flex items-center gap-2"
                                        >
                                            <Hash className="w-3 h-3" /> Copy ID
                                        </motion.button>
                                        <motion.button
                                            whileHover={{ scale: 1.1 }}
                                            whileTap={{ scale: 0.9 }}
                                            onClick={() => setSelectedNote(null)}
                                            className="cursor-pointer text-gray-400 hover:text-white transition-colors p-1"
                                        >
                                            <X className="w-5 h-5" />
                                        </motion.button>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 mb-6">
                                    <span className="bg-gray-800 text-gray-200 text-xs px-2.5 py-1 rounded-full border border-gray-600 font-medium">{selectedNote.subject || 'General'}</span>
                                    <span className="text-orange-400 text-xs px-2.5 py-1 rounded-full border border-orange-500/30 bg-orange-500/10 font-medium">{selectedNote.priority || 'medium'}</span>
                                </div>

                                {/* Tabs */}
                                <div className="flex space-x-1 bg-[#1f2937] p-1 rounded-lg mb-6 w-fit">
                                    {['Study Notes', 'Summary', 'History', 'Related'].map((tab) => (
                                        <motion.button
                                            whileHover={{ y: -2 }}
                                            whileTap={{ scale: 0.95 }}
                                            key={tab}
                                            onClick={() => setActiveTab(tab)}
                                            className={`cursor-pointer px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activeTab === tab
                                                ? 'bg-[#111827] text-white shadow-sm'
                                                : 'text-gray-400 hover:text-gray-200'
                                                }`}
                                        >
                                            {tab}
                                        </motion.button>
                                    ))}
                                </div>

                                {/* Content Area */}
                                <div className="bg-[#1f2937]/30 rounded-xl p-6 border border-gray-800 min-h-[150px] mb-6">
                                    {activeTab === 'Summary' && (
                                        <div className="pt-2">
                                            <p className="text-gray-300 leading-relaxed text-sm">
                                                {selectedNote.summary || "No content available."}
                                            </p>
                                        </div>
                                    )}

                                    {activeTab === 'Study Notes' && (
                                        <div className="space-y-4">
                                            {/* Dynamic content rendering */}
                                            {(() => {
                                                let contentData: any = null;
                                                try {
                                                    // Try parsing full_content as JSON
                                                    if (selectedNote.full_content && selectedNote.full_content.trim().startsWith('{')) {
                                                        contentData = JSON.parse(selectedNote.full_content);
                                                    } else if (selectedNote.full_content && selectedNote.full_content.includes("```json")) {
                                                        const jsonStr = selectedNote.full_content.split("```json")[1].split("```")[0];
                                                        contentData = JSON.parse(jsonStr);
                                                    }
                                                } catch (e) {
                                                    console.log("Not JSON content");
                                                }

                                                if (contentData) {
                                                    // RENDER NEW STRUCTURED FORMAT
                                                    return (
                                                        <div className="space-y-6">
                                                            <div className="flex items-center justify-between text-xs text-gray-500 border-b border-gray-700 pb-2">
                                                                <span>Priority: <span className={`font-bold ${contentData.revision_priority === 'HIGH' ? 'text-red-400' : 'text-green-400'}`}>{contentData.revision_priority || 'NORMAL'}</span></span>
                                                                <span>Topic: {contentData.topic}</span>
                                                            </div>



                                                            <div>
                                                                <h4 className="text-white font-bold mb-3 text-sm">Core Concepts</h4>
                                                                <div className="grid gap-4">
                                                                    {contentData.core_concepts?.map((concept: any, idx: number) => (
                                                                        <div key={idx} className="bg-gray-800/50 p-3 rounded-lg border border-gray-700">
                                                                            <div className="flex justify-between items-start mb-1">
                                                                                <h5 className="text-primary font-medium text-sm">{concept.concept}</h5>
                                                                                <span className="text-[10px] uppercase tracking-wider text-gray-500 border border-gray-700 px-1.5 rounded">{concept.difficulty}</span>
                                                                            </div>
                                                                            <p className="text-gray-300 text-xs leading-relaxed mb-2">{concept.explanation}</p>
                                                                            {concept.key_terms && (
                                                                                <div className="flex flex-wrap gap-1">
                                                                                    {concept.key_terms.map((term: string, tIdx: number) => (
                                                                                        <button
                                                                                            key={tIdx}
                                                                                            onClick={() => {
                                                                                                setSearchTerm(term);
                                                                                                setSelectedNote(null);
                                                                                            }}
                                                                                            className="text-[10px] text-gray-400 bg-gray-800 hover:bg-gray-700 hover:text-gray-200 px-1.5 py-0.5 rounded cursor-pointer transition-colors"
                                                                                        >
                                                                                            #{term}
                                                                                        </button>
                                                                                    ))}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>

                                                            {contentData.key_takeaways && (
                                                                <div>
                                                                    <h4 className="text-white font-bold mb-2 text-sm">Key Takeaways</h4>
                                                                    <ul className="list-disc pl-4 space-y-1">
                                                                        {contentData.key_takeaways.map((takeaway: string, idx: number) => (
                                                                            <li key={idx} className="text-gray-300 text-sm">{takeaway}</li>
                                                                        ))}
                                                                    </ul>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                } else {
                                                    // FALLBACK TO OLD FORMAT (TEXT/SUMMARY)
                                                    return (
                                                        <>
                                                            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                                                                <span>Compression Ratio: ~{selectedNote.full_content?.length ? Math.round((selectedNote.summary?.length / selectedNote.full_content.length) * 100) : 65}%</span>
                                                                <span>Reading Time: {Math.ceil((selectedNote.full_content?.split(' ').length || 100) / 200)} min</span>
                                                            </div>
                                                            <div className="prose prose-invert prose-sm max-w-none">
                                                                {selectedNote.full_content ? (
                                                                    <div className="whitespace-pre-wrap text-gray-300">
                                                                        {selectedNote.full_content}
                                                                    </div>
                                                                ) : (
                                                                    <div className="text-gray-400 italic">No compressed content details available.</div>
                                                                )}
                                                            </div>
                                                        </>
                                                    );
                                                }
                                            })()}
                                        </div>
                                    )}

                                    {activeTab === 'History' && (
                                        <div className="pt-2">
                                            <div className="mb-6 pb-6 border-b border-gray-800">
                                                <div className="grid grid-cols-1 gap-4 text-sm">
                                                    <div className="flex items-center justify-between text-gray-400">
                                                        <span className="font-medium text-gray-500">Created:</span>
                                                        <span className="text-gray-200 font-mono">{selectedNote.date}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <h4 className="text-white font-serif font-bold mb-4">Revision History</h4>
                                            <div className="space-y-4">
                                                <div className="flex gap-4 items-start">
                                                    <span className="text-gray-500 text-xs w-24 pt-0.5 font-mono">{selectedNote.date.split(',')[0]}</span>
                                                    <span className="text-gray-300 text-sm">Initial note creation and compression</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {activeTab === 'Related' && (
                                        <div className="space-y-3 pt-2">
                                            {(() => {
                                                const related = notes.filter((n: any) =>
                                                    n.id !== selectedNote.id &&
                                                    n.subject === selectedNote.subject &&
                                                    n.title !== selectedNote.title // Prevent same-title duplicates
                                                );

                                                if (related.length > 0) {
                                                    return related.map((relatedNote: any) => (
                                                        <div
                                                            key={relatedNote.id}
                                                            onClick={() => setSelectedNote(relatedNote)}
                                                            className="p-3 bg-gray-800/50 rounded-lg border border-gray-700 hover:border-primary/30 transition-colors cursor-pointer flex justify-between items-center group"
                                                        >
                                                            <div>
                                                                <h5 className="text-sm font-medium text-gray-200 group-hover:text-primary transition-colors">{relatedNote.title}</h5>
                                                                <p className="text-xs text-gray-500">{relatedNote.subject} • Click to view</p>
                                                            </div>
                                                            <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-primary" />
                                                        </div>
                                                    ));
                                                } else {
                                                    return (
                                                        <div className="text-gray-500 text-sm italic py-4 text-center">
                                                            No related notes found in this subject.
                                                        </div>
                                                    );
                                                }
                                            })()}
                                        </div>
                                    )}
                                </div>

                                {/* Footer Tags */}
                                {selectedNote.tags && (
                                    <div className="flex flex-wrap gap-2">
                                        {selectedNote.tags.map((tag: string) => (
                                            <motion.button
                                                whileHover={{ scale: 1.05 }}
                                                whileTap={{ scale: 0.95 }}
                                                key={tag}
                                                onClick={() => {
                                                    setSearchTerm(tag);
                                                    setSelectedNote(null);
                                                }}
                                                className="flex items-center bg-[#1f2937] hover:bg-gray-800 text-gray-400 hover:text-gray-200 text-xs px-3 py-1.5 rounded-full border border-gray-700 hover:border-gray-500 transition-colors cursor-pointer"
                                            >
                                                <Hash className="w-3 h-3 mr-1 opacity-50" />
                                                {tag}
                                            </motion.button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )
            }
            {/* Delete Confirmation Modal */}
            {
                noteToDelete && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
                        <div className="bg-[#111827] border border-gray-700 rounded-xl w-full max-w-sm shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
                            <h3 className="text-xl font-bold text-white mb-2">Delete note?</h3>
                            <p className="text-gray-400 text-sm mb-6 leading-relaxed">
                                This action cannot be undone. This will permanently remove the note and its associated data.
                            </p>

                            <div className="flex gap-3 justify-end">
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => setNoteToDelete(null)}
                                    className="cursor-pointer px-4 py-2 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                                >
                                    Cancel
                                </motion.button>
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={handleDeleteNote}
                                    className="cursor-pointer px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition-colors flex items-center gap-2"
                                >
                                    <Trash2 className="w-4 h-4" /> Delete
                                </motion.button>
                            </div>
                        </div>
                    </div>
                )
            }
            {/* Simple Toast Notification */}
            <AnimatePresence>
                {showToast && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        className="fixed bottom-8 right-8 z-[100] bg-[#1f2937] border border-green-500/30 text-white px-4 py-3 rounded-lg shadow-2xl flex items-center gap-3"
                    >
                        <div className="bg-green-500/10 p-1.5 rounded-full">
                            <CheckCircle className="w-4 h-4 text-green-500" />
                        </div>
                        <span className="text-sm font-medium">Note ID copied to clipboard</span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default function NotesPage() {
    return (
        <Suspense fallback={<div className="text-white p-8">Loading...</div>}>
            <NotesContent />
        </Suspense>
    );
}
