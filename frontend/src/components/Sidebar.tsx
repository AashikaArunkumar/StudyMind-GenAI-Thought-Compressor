"use client";
import React from 'react';
import Link from 'next/link';
import { Home, Book, FileText, Calendar, Clock, HelpCircle, TrendingUp, GraduationCap, Lightbulb } from 'lucide-react';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

const navItems = [
    { name: 'Dashboard', href: '/', icon: Home },
    { name: 'Notes', href: '/upload', icon: Book },
    { name: 'Quizzes', href: '/quiz', icon: FileText },
    { name: 'Planner', href: '/planner', icon: Calendar },
    { name: 'Focus Timer', href: '/focus', icon: Clock },
    { name: 'Ask a Doubt', href: '/doubt', icon: HelpCircle },
    { name: 'Recommendations', href: '/recommendations', icon: Lightbulb },
    { name: 'My Progress', href: '/progress', icon: TrendingUp },
];

export default function Sidebar() {
    const pathname = usePathname();

    return (
        <div className="fixed inset-y-0 left-0 w-64 bg-[#0b0f14] border-r border-[#1f2937] flex flex-col z-50">
            {/* Logo */}
            <div className="flex items-center h-16 px-6 border-b border-[#1f2937]">
                <GraduationCap className="w-8 h-8 text-primary mr-3" />
                <span className="text-xl font-serif font-bold text-white tracking-wide">
                    StudyMind
                </span>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.name}
                            href={item.href}
                            className={clsx(
                                "group flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-all duration-200",
                                isActive
                                    ? "bg-[#1f2937]/50 text-white border-l-4 border-primary"
                                    : "text-gray-400 hover:bg-[#1f2937]/30 hover:text-white"
                            )}
                        >
                            <Icon
                                className={clsx(
                                    "mr-3 h-5 w-5 transition-colors",
                                    isActive ? "text-primary" : "text-gray-500 group-hover:text-gray-300"
                                )}
                            />
                            {item.name}
                        </Link>
                    );
                })}
            </nav>

            {/* User / Footer */}
            <div className="p-4 border-t border-[#1f2937]">
                <button className="flex items-center w-full px-4 py-2 text-sm font-medium text-gray-400 hover:text-white transition-colors">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold mr-3">
                        S
                    </div>
                    <span>Scholar Account</span>
                </button>
            </div>
        </div>
    );
}
