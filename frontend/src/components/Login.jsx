import React from 'react';

export default function Login() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
      <div className="p-8 bg-white rounded-lg shadow-md text-center max-w-sm w-full">
        <h1 className="text-2xl font-bold mb-6 text-gray-800">SecureStart</h1>
        <p className="text-sm text-gray-600 mb-6">Website Security Assessment for Small Businesses</p>
        <button className="w-full px-4 py-2 bg-blue-600 text-white font-semibold rounded hover:bg-blue-700 transition">
          Continue with Google
        </button>
      </div>
    </div>
  );
}