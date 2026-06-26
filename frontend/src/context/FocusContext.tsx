"use client";
import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

interface FocusContextType {
    timeLeft: number;
    isActive: boolean;
    mode: 'focus' | 'short' | 'long';
    stats: { total_minutes: number; session_count: number };
    notification: string | null;
    setTimer: (m: 'focus' | 'short' | 'long') => void;
    toggleTimer: () => void;
    setNotification: (msg: string | null) => void;
    clearNotification: () => void;
    resetTimer: () => void;
}

const FocusContext = createContext<FocusContextType | undefined>(undefined);

export function FocusProvider({ children }: { children: React.ReactNode }) {
    const [timeLeft, setTimeLeft] = useState(25 * 60);
    const [isActive, setIsActive] = useState(false);
    const [mode, setMode] = useState<'focus' | 'short' | 'long'>('focus');
    const [stats, setStats] = useState({ total_minutes: 0, session_count: 0 });
    const [notification, setNotification] = useState<string | null>(null);
    const USER_ID = "test_user";

    const fetchStats = async () => {
        try {
            const res = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/focus/stats`, {
                user_id: USER_ID
            });
            if (res.data.stats) {
                setStats(res.data.stats);
            }
        } catch (e) {
            console.error("Failed to fetch focus stats", e);
        }
    };

    const logSession = async (durationMinutes: number) => {
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/focus`, {
                user_id: USER_ID,
                task: "Focus Session",
                duration_minutes: durationMinutes
            });
            fetchStats();
        } catch (e) {
            console.error("Failed to log session", e);
        }
    };

    // Load state from localStorage on mount
    useEffect(() => {
        const storedEndTime = localStorage.getItem('focusEndTime');
        const storedMode = localStorage.getItem('focusMode') as any;
        const storedIsActive = localStorage.getItem('focusIsActive') === 'true';
        const storedTimeLeft = localStorage.getItem('focusTimeLeft');

        if (storedMode) setMode(storedMode);

        if (storedIsActive && storedEndTime) {
            const now = Math.floor(Date.now() / 1000);
            const end = parseInt(storedEndTime);
            const remaining = end - now;

            if (remaining > 0) {
                setTimeLeft(remaining);
                setIsActive(true);
            } else {
                // Timer finished while away
                setIsActive(false);
                setTimeLeft(0);
                localStorage.removeItem('focusIsActive');
                localStorage.removeItem('focusEndTime');
                localStorage.removeItem('focusTimeLeft');

                // Log it if it was a focus session
                if (storedMode === 'focus') {
                    // Default focus duration is 25, unless we store custom durations later
                    logSession(25);
                }
            }
        } else if (!storedIsActive && storedTimeLeft) {
            // Restore paused timer
            setTimeLeft(parseInt(storedTimeLeft));
            setIsActive(false);
        }

        fetchStats();
    }, []);

    // Timer Tick
    useEffect(() => {
        let interval: any = null;
        if (isActive && timeLeft > 0) {
            interval = setInterval(() => {
                setTimeLeft((prev) => {
                    const newVal = prev - 1;
                    if (newVal <= 0) {
                        // Timer Finished
                        clearInterval(interval);
                        setIsActive(false);
                        localStorage.removeItem('focusIsActive');
                        localStorage.removeItem('focusEndTime');
                        localStorage.removeItem('focusTimeLeft');

                        let duration = 25;

                        if (mode === 'short') {
                            duration = 5;
                        }
                        if (mode === 'long') {
                            duration = 15;
                        }

                        // Only log actual focus sessions
                        if (mode === 'focus') {
                            logSession(duration);
                        }

                        const audio = new Audio('/notification.mp3');
                        audio.play().catch(e => console.log("Audio play failed"));
                        setNotification("Great job! Session complete.");
                        return 0;
                    }
                    return newVal;
                });
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [isActive, mode]);

    const setTimer = (m: 'focus' | 'short' | 'long') => {
        setMode(m);
        setIsActive(false);
        localStorage.setItem('focusMode', m);
        localStorage.removeItem('focusIsActive');
        localStorage.removeItem('focusEndTime');
        localStorage.removeItem('focusTimeLeft');

        if (m === 'focus') setTimeLeft(25 * 60);
        if (m === 'short') setTimeLeft(5 * 60);
        if (m === 'long') setTimeLeft(15 * 60);
    }

    const toggleTimer = () => {
        const newIsActive = !isActive;
        setIsActive(newIsActive);
        localStorage.setItem('focusIsActive', String(newIsActive));

        if (newIsActive) {
            // Started
            const now = Math.floor(Date.now() / 1000);
            const end = now + timeLeft;
            localStorage.setItem('focusEndTime', String(end));
            localStorage.removeItem('focusTimeLeft');
        } else {
            // Paused
            localStorage.removeItem('focusEndTime');
            localStorage.setItem('focusTimeLeft', String(timeLeft));
        }
    };

    const resetTimer = () => {
        setIsActive(false);
        localStorage.removeItem('focusIsActive');
        localStorage.removeItem('focusEndTime');
        localStorage.removeItem('focusTimeLeft');

        if (mode === 'focus') setTimeLeft(25 * 60);
        if (mode === 'short') setTimeLeft(5 * 60);
        if (mode === 'long') setTimeLeft(15 * 60);
    }

    return (
        <FocusContext.Provider value={{
            timeLeft, isActive, mode, stats, notification, clearNotification: () => setNotification(null),
            setTimer, toggleTimer, resetTimer, setNotification
        }}>
            {children}
        </FocusContext.Provider>
    );
}

export function useFocus() {
    const context = useContext(FocusContext);
    if (!context) {
        throw new Error("useFocus must be used within a FocusProvider");
    }
    return context;
}
