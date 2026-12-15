import { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { readSessionStatus } from '../hooks/useSessionMonitor';
import { updateSessionInfo } from '../store/authSlice';
import Button from './ui/Button';

export default function SessionWarningModal() {
    const sessionInfo = useAppSelector((state) => state.auth.sessionInfo);
    const dispatch = useAppDispatch();
    const [now, setNow] = useState(Date.now);
    const [dismissedExpiry, setDismissedExpiry] = useState<number>();
    const [extending, setExtending] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!sessionInfo?.receivedAt) return;
        const tick = () => setNow(Date.now());
        tick();
        const timer = window.setInterval(tick, 1000);
        return () => window.clearInterval(timer);
    }, [sessionInfo]);

    if (!sessionInfo?.receivedAt || dismissedExpiry === sessionInfo.expiresAt) return null;
    const serverNow = sessionInfo.serverTime + Math.max(0, now - sessionInfo.receivedAt);
    if (serverNow < sessionInfo.warningAt) return null;

    const timeRemaining = Math.max(0, Math.ceil((sessionInfo.expiresAt - serverNow) / 1000));
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;
    const dismiss = () => { setDismissedExpiry(sessionInfo.expiresAt); setError(''); };

    const extend = async () => {
        setError('');
        setExtending(true);
        try {
            dispatch(updateSessionInfo(await readSessionStatus(true)));
        } catch {
            setError('Could not extend your session. Try again.');
        } finally {
            setExtending(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black bg-opacity-50 p-4">
            <div role="alertdialog" aria-modal="true" aria-labelledby="session-expiry-title"
                className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
                <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <AlertCircle className="h-6 w-6 shrink-0 text-orange-600" />
                        <div>
                            <h3 id="session-expiry-title" className="text-lg font-semibold text-gray-900">Session Expiring Soon</h3>
                            <p className="text-sm text-gray-600">Your session will expire in{' '}
                                <span className="font-semibold text-orange-600 tabular-nums">
                                    {minutes}:{seconds.toString().padStart(2, '0')}
                                </span>
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={dismiss} aria-label="Close warning" className="text-gray-500 hover:text-gray-800">
                        <X className="h-5 w-5" />
                    </button>
                </div>
                <p className="mb-4 text-sm text-gray-600">
                    {sessionInfo.canExtend ? 'Choose Stay Logged In to extend your session.' : 'You’ll need to sign in again when this session ends.'}
                </p>
                {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={dismiss}>Dismiss</Button>
                    {sessionInfo.canExtend && <Button type="button" isLoading={extending} disabled={!timeRemaining}
                        onClick={extend}>Stay Logged In</Button>}
                </div>
            </div>
        </div>
    );
}
