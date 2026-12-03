import React, { useState, useEffect } from 'react';

/**
 * Displays the user's Google profile image when available, with automatic fallback
 * to crisp 2-letter initials (never rendering a raw URL string).
 */
export default function UserAvatar({ user, size = 'sm' }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user?.avatar]);

  const dimensions =
    size === 'md'
      ? 'w-8 h-8 rounded-lg text-xs'
      : 'w-6 h-6 rounded-lg text-[10px]';

  const getInitials = () => {
    if (user?.avatar && !user.avatar.startsWith('http')) {
      return user.avatar.substring(0, 2).toUpperCase();
    }
    if (user?.name) {
      return user.name
        .trim()
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .substring(0, 2)
        .toUpperCase();
    }
    return 'SS';
  };

  if (user?.avatar && user.avatar.startsWith('http') && !imgError) {
    return (
      <img
        src={user.avatar}
        alt={user?.name || 'User avatar'}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dimensions} border border-lavender/30 object-cover shrink-0 bg-charcoal-900`}
      />
    );
  }

  return (
    <div
      className={`${dimensions} bg-gradient-to-tr from-lavender/30 to-peach/30 border border-lavender/25 flex items-center justify-center font-bold text-white shrink-0`}
    >
      {getInitials()}
    </div>
  );
}
