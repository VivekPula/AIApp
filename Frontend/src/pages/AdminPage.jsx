import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request } from '../api';

const AdminPage = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    const loadStats = async () => {
      try {
        const data = await request('/api/admin/stats');
        setStats(data);
      } catch (err) {
        if (err.status === 401) {
          localStorage.removeItem('token');
          navigate('/login');
          return;
        }
        setError(err.message || 'Failed to load stats');
      }
    };

    loadStats();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        {error ? (
          <div className="rounded bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : !stats ? (
          <p className="text-sm text-gray-500 text-center">Loading stats...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-sm font-medium text-gray-500">Resolved by AI</p>
              <p className="mt-2 text-3xl font-semibold text-gray-900">{stats.resolvedByAi}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-sm font-medium text-gray-500">Escalated to human</p>
              <p className="mt-2 text-3xl font-semibold text-gray-900">{stats.escalatedToHuman}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPage;
