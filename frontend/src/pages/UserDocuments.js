import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const UserDocuments = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [userInfo, setUserInfo] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchUserData();
      fetchDocuments();
    }
  }, [userId, user]);

  const fetchUserData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:3001/api/users/${userId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setUserInfo(data);
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
      toast.error('Failed to fetch user data');
    }
  };

  const fetchDocuments = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:3001/api/kyc/user/${userId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setDocuments(data);
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
      toast.error('Failed to fetch documents');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyDocument = async (docId, isVerified) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:3001/api/kyc/${docId}/verify`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ isVerified })
      });

      if (response.ok) {
        toast.success(`Document ${isVerified ? 'verified' : 'rejected'} successfully`);
        fetchDocuments();
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to update document status');
      }
    } catch (error) {
      console.error('Error updating document:', error);
      toast.error('Failed to update document status');
    }
  };

  const getDocumentIcon = (type) => {
    switch (type) {
      case 'aadhaar': return '🆔';
      case 'pan': return '📄';
      case 'bank_details': return '🏦';
      case 'photo': return '📸';
      default: return '📎';
    }
  };

  const getDocumentName = (type) => {
    switch (type) {
      case 'aadhaar': return 'Aadhaar Card';
      case 'pan': return 'PAN Card';
      case 'bank_details': return 'Bank Details';
      case 'photo': return 'Profile Photo';
      default: return type;
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-red-600">Access denied. Admin privileges required.</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg">Loading user documents...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/admin')}
            className="text-blue-600 hover:text-blue-800 mb-4 flex items-center"
          >
            <span className="mr-2">←</span>
            Back to Admin Dashboard
          </button>
          
          {userInfo && (
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="w-16 h-16 bg-gray-300 rounded-full flex items-center justify-center">
                  <span className="text-xl font-medium text-gray-700">
                    {userInfo.first_name?.[0]}{userInfo.last_name?.[0]}
                  </span>
                </div>
                <div className="ml-6">
                  <h1 className="text-2xl font-bold text-gray-900">
                    {userInfo.first_name} {userInfo.last_name}
                  </h1>
                  <p className="text-gray-600">{userInfo.email}</p>
                  <p className="text-sm text-gray-500">
                    {userInfo.role} • {userInfo.department_name || 'No department'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Documents Section */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-900">KYC Documents</h2>
            <p className="text-sm text-gray-600 mt-1">
              Review and verify uploaded documents
            </p>
          </div>

          <div className="p-6">
            {documents.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 text-6xl mb-4">📄</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No documents uploaded</h3>
                <p className="text-gray-600">This user hasn't uploaded any KYC documents yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {documents.map((doc) => (
                  <div key={doc.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center">
                        <span className="text-2xl mr-3">{getDocumentIcon(doc.document_type)}</span>
                        <div>
                          <h3 className="font-medium text-gray-900">
                            {getDocumentName(doc.document_type)}
                          </h3>
                          <p className="text-sm text-gray-500">{doc.file_name}</p>
                        </div>
                      </div>
                      <div className="flex items-center">
                        {doc.is_verified ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            <span className="mr-1">✓</span>
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                            <span className="mr-1">⏳</span>
                            Pending
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mb-4">
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>Size: {(doc.file_size / 1024).toFixed(1)} KB</p>
                        <p>Uploaded: {new Date(doc.uploaded_at).toLocaleDateString()}</p>
                        {doc.verified_at && (
                          <p>Verified: {new Date(doc.verified_at).toLocaleDateString()}</p>
                        )}
                        {doc.verified_by_name && (
                          <p>Verified by: {doc.verified_by_name}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <a
                        href={`http://localhost:3001/${doc.file_path}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 text-sm font-medium flex items-center"
                      >
                        <span className="mr-1">👁️</span>
                        View Document
                      </a>

                      {!doc.is_verified && (
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleVerifyDocument(doc.id, true)}
                            className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm"
                          >
                            Verify
                          </button>
                          <button
                            onClick={() => handleVerifyDocument(doc.id, false)}
                            className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-sm"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Document Types Status */}
        <div className="mt-8 bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Document Verification Status</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {['aadhaar', 'pan', 'bank_details', 'photo'].map((type) => {
              const doc = documents.find(d => d.document_type === type);
              return (
                <div key={type} className="text-center p-4 border border-gray-200 rounded-lg">
                  <div className="text-2xl mb-2">{getDocumentIcon(type)}</div>
                  <div className="text-sm font-medium text-gray-900 mb-1">
                    {getDocumentName(type)}
                  </div>
                  <div className={`text-xs px-2 py-1 rounded-full ${
                    doc?.is_verified 
                      ? 'bg-green-100 text-green-800' 
                      : doc 
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-gray-100 text-gray-800'
                  }`}>
                    {doc?.is_verified ? 'Verified' : doc ? 'Pending' : 'Not Uploaded'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserDocuments;
