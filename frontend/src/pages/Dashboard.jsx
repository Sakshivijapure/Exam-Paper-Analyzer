import React, { useState, useEffect, useRef } from 'react';
import { 
  GraduationCap, 
  UploadCloud, 
  FileText, 
  Trash2, 
  LogOut, 
  PieChart as PieIcon, 
  BarChart3 as BarIcon, 
  MessageSquare, 
  Send, 
  FileCheck, 
  Search, 
  AlertCircle, 
  Sparkles, 
  Plus, 
  Calendar, 
  TrendingUp, 
  Loader2,
  CheckCircle,
  HelpCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart as RechartsPieChart, 
  Pie, 
  Cell, 
  Legend 
} from 'recharts';
import { examApi } from '../api/api';
import './Dashboard.css';

const CHART_COLORS = ['#6366f1', '#a855f7', '#14b8a6', '#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#ec4899'];

export default function Dashboard({ user, onLogout }) {
  const [history, setHistory] = useState([]);
  const [activeUploadId, setActiveUploadId] = useState(null);
  const [selectedUploadData, setSelectedUploadData] = useState(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [isUploading, setIsUploading] = useState(false);
  const [subject, setSubject] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploadProgressList, setUploadProgressList] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopicFilter, setSelectedTopicFilter] = useState('All');
  const [chatMessages, setChatMessages] = useState([]);
  const [currentChatMessage, setCurrentChatMessage] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const chatBottomRef = useRef(null);
  const [selectedSyllabusFile, setSelectedSyllabusFile] = useState(null);
  const [syllabusComparePapers, setSyllabusComparePapers] = useState([]);
  const [isComparingSyllabus, setIsComparingSyllabus] = useState(false);
  const [syllabusResult, setSyllabusResult] = useState(null);
  const [checkedPaperIds, setCheckedPaperIds] = useState([]);

  useEffect(() => {
    fetchHistory();
    const welcomeMessage = {
      sender: 'ai',
      response: `### 👋 Hello! I am your SmartExam AI Assistant.
      
Upload past papers in the upload panel, and I will analyze them to show topics frequency and weightage.

You can ask me questions about your exam papers, topics, predictions, or study plans!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setChatMessages([welcomeMessage]);
  }, []);

  useEffect(() => {
    if (activeUploadId !== null && activeUploadId !== undefined) {
      if (activeUploadId !== 0) {
        fetchUploadDetails(activeUploadId);
        setSyllabusResult(null);
      }
    } else {
      setSelectedUploadData(null);
    }
  }, [activeUploadId]);

  const handleCheckboxChange = (id) => {
    setCheckedPaperIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleViewCombined = async () => {
    if (checkedPaperIds.length < 2) return;
    setIsLoadingHistory(true);
    try {
      const data = await examApi.getCombinedDetails(checkedPaperIds);
      setSelectedUploadData(data);
      setActiveUploadId(0);
      setActiveTab('overview');
      const combinedMsg = {
        sender: 'ai',
        response: `### 📊 Combined Analysis Active
        
I have aggregated the data from **${checkedPaperIds.length} papers** for **${data.upload.subject}**. Total questions: **${data.upload.total_questions}**.

**Most Repeated Topics across these papers**:
${data.weightages.slice(0, 4).map((w, idx) => `${idx + 1}. **${w.topic}** (appeared in ${w.paper_count} out of ${w.total_papers} papers, contributing ${w.percentage}% of total questions)`).join('\n')}

I suggest focusing your study plan on **${data.weightages[0]?.topic || 'the top topics'}**. Ask me to create a study plan whenever you are ready!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages(prev => [...prev, combinedMsg]);
    } catch (err) {
      toast.error('Failed to load combined analysis');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeUploadId, activeTab]);

  const fetchHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const data = await examApi.getHistory();
      setHistory(data);
      if (data.length > 0 && !activeUploadId) {
        setActiveUploadId(data[0].id);
      }
    } catch (err) {
      toast.error('Failed to load upload history');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const fetchUploadDetails = async (id) => {
    try {
      const data = await examApi.getUploadDetails(id);
      setSelectedUploadData(data);
      
      const loadedMsg = {
        sender: 'ai',
        response: `### 📂 Loaded: **${data.upload.file_name}**
        
Total questions: **${data.upload.total_questions}** for **${data.upload.subject}**.

Ask me anything about this paper!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages(prev => [...prev, loadedMsg]);
    } catch (err) {
      toast.error('Failed to load paper details');
    }
  };

  const handleDeletePaper = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this paper and its analysis?')) return;
    
    setIsDeleting(true);
    try {
      await examApi.deleteUpload(id);
      toast.success('Paper deleted successfully');
      
      const updatedHistory = history.filter(item => item.id !== id);
      setHistory(updatedHistory);
      setCheckedPaperIds(prev => prev.filter(item => item !== id));
      
      if (activeUploadId === id) {
        if (updatedHistory.length > 0) {
          setActiveUploadId(updatedHistory[0].id);
        } else {
          setActiveUploadId(null);
          setSelectedUploadData(null);
        }
      }
    } catch (err) {
      toast.error('Failed to delete paper');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      validateAndAddFiles(files);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      validateAndAddFiles(files);
    }
  };

  const validateAndAddFiles = (files) => {
    const validFiles = [];
    files.forEach(file => {
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      if (['.pdf', '.png', '.jpg', '.jpeg'].includes(ext)) {
        validFiles.push(file);
      } else {
        toast.error(`Invalid format for ${file.name}. Only PDF, PNG, or JPG allowed.`);
      }
    });

    if (validFiles.length > 0) {
      setSelectedFiles(prev => {
        const existingNames = prev.map(f => `${f.name}-${f.size}`);
        const newFiles = validFiles.filter(f => !existingNames.includes(`${f.name}-${f.size}`));
        return [...prev, ...newFiles];
      });
    }
  };

  const handleRemoveFile = (indexToRemove) => {
    setSelectedFiles(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      toast.error('Please select at least one exam paper file');
      return;
    }
    if (!subject.trim()) {
      toast.error('Please enter the subject name');
      return;
    }
    setIsUploading(true);
    const initialProgress = selectedFiles.map(file => ({
      name: file.name,
      status: 'pending',
      errorMsg: ''
    }));
    setUploadProgressList(initialProgress);
    const successfullyUploadedIds = [];
    let lastResponse = null;
    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      setUploadProgressList(prev => prev.map((item, idx) => 
        idx === i ? { ...item, status: 'uploading' } : item
      ));
      try {
        const response = await examApi.uploadPaper(file, subject.trim());
        successfullyUploadedIds.push(response.upload.id);
        lastResponse = response;
        setUploadProgressList(prev => prev.map((item, idx) => 
          idx === i ? { ...item, status: 'success' } : item
        ));
      } catch (err) {
        console.error(`Error uploading ${file.name}:`, err);
        setUploadProgressList(prev => prev.map((item, idx) => 
          idx === i ? { ...item, status: 'error', errorMsg: err.message || 'Failed to analyze' } : item
        ));
        toast.error(`Failed to analyze: ${file.name}`);
      }
      await new Promise(resolve => setTimeout(resolve, 800));
    }
    try {
      const data = await examApi.getHistory();
      setHistory(data);
      if (successfullyUploadedIds.length >= 2) {
        toast.success(`Successfully analyzed ${successfullyUploadedIds.length} papers! Combining analytics...`);
        setCheckedPaperIds(successfullyUploadedIds);
        const combinedData = await examApi.getCombinedDetails(successfullyUploadedIds);
        setSelectedUploadData(combinedData);
        setActiveUploadId(0);
        setActiveTab('overview');
        const welcomeMessage = {
          sender: 'ai',
          response: `### 📊 Combined Analysis Active
          
I have aggregated the data from **${successfullyUploadedIds.length} papers** for **${combinedData.upload.subject}**. Total questions: **${combinedData.upload.total_questions}**.

**Most Repeated Topics across these papers**:
${combinedData.weightages.slice(0, 4).map((w, idx) => `${idx + 1}. **${w.topic}** (appeared in ${w.paper_count} out of ${w.total_papers} papers, contributing ${w.percentage}% of total questions)`).join('\n')}

I suggest focusing your study plan on **${combinedData.weightages[0]?.topic || 'the top topics'}**. Ask me to create a study plan whenever you are ready!`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setChatMessages(prev => [...prev, welcomeMessage]);
      } else if (successfullyUploadedIds.length === 1) {
        toast.success('Paper uploaded and analyzed successfully!');
        setActiveUploadId(successfullyUploadedIds[0]);
        if (lastResponse) {
          setSelectedUploadData(lastResponse);
        }
      }
      if (successfullyUploadedIds.length > 0) {
        setSelectedFiles([]);
        setSubject('');
      }
    } catch (err) {
      toast.error('Failed to refresh history after upload');
    } finally {
      setIsUploading(false);
      setUploadProgressList([]);
    }
  };

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    if (!currentChatMessage.trim() || isSendingChat) return;

    const text = currentChatMessage.trim();
    setCurrentChatMessage('');
    
    const userMsg = {
      sender: 'user',
      response: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMsg]);

    setIsSendingChat(true);
    try {
      const result = await examApi.chatWithAI(
        activeUploadId, 
        text, 
        activeUploadId === 0 ? checkedPaperIds : null
      );
      const aiMsg = {
        sender: 'ai',
        response: result.response,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      
      setChatMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      toast.error('AI chat connection error');
    } finally {
      setIsSendingChat(false);
    }
  };

  const triggerChatQuickAction = (actionText) => {
    setCurrentChatMessage(actionText);
    setTimeout(() => {
      const form = document.getElementById('chat-form');
      if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }, 50);
  };

  const handleSyllabusPaperCheckboxChange = (id) => {
    setSyllabusComparePapers(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSyllabusFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedSyllabusFile(e.target.files[0]);
    }
  };

  const handleSyllabusCompareSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSyllabusFile) {
      toast.error('Please choose a syllabus PDF');
      return;
    }
    if (syllabusComparePapers.length === 0) {
      toast.error('Please select at least one paper to compare against');
      return;
    }

    setIsComparingSyllabus(true);
    try {
      const result = await examApi.compareSyllabus(selectedSyllabusFile, syllabusComparePapers);
      setSyllabusResult(result);
      toast.success('Syllabus compared successfully!');
    } catch (err) {
      toast.error(err.message || 'Syllabus comparison failed');
    } finally {
      setIsComparingSyllabus(false);
    }
  };

  const filteredQuestions = selectedUploadData?.questions.filter(q => {
    const textMatch = q.question_text.toLowerCase().includes(searchQuery.toLowerCase());
    const topicMatch = selectedTopicFilter === 'All' || q.predicted_topic.split(', ').map(t => t.trim()).includes(selectedTopicFilter);
    return textMatch && topicMatch;
  }) || [];

  const uniqueTopicsInPaper = selectedUploadData ? 
    ['All', ...selectedUploadData.weightages.map(w => w.topic)] : ['All'];

  return (
    <div className="dashboard-container">
      <aside className="dashboard-sidebar">
        <div className="sidebar-header">
          <div className="brand-icon-wrapper">
            <GraduationCap size={20} color="#fff" />
          </div>
          <h2>SmartExam AI</h2>
        </div>

        <div className="history-section">
          <div className="history-title">Analyzed Papers</div>
          
          {history.length >= 2 && !isLoadingHistory && (
            <div className="combined-tip-banner" style={{
              background: 'rgba(99, 102, 241, 0.05)',
              border: '1px solid rgba(99, 102, 241, 0.15)',
              borderRadius: '8px',
              padding: '10px',
              fontSize: '12px',
              color: 'var(--text-muted)',
              marginBottom: '12px',
              textAlign: 'left',
              display: 'flex',
              gap: '8px'
            }}>
              <Sparkles size={14} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Tip:</strong> Check 2 or more papers below and click <strong>"Analyze Combined"</strong> to view aggregated trends!
              </span>
            </div>
          )}

          {isLoadingHistory ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '20px' }}>
              <Loader2 className="spinner" size={24} color="var(--primary)" />
            </div>
          ) : (
            <div className="history-list">
              {checkedPaperIds.length >= 2 && (
                <button 
                  className="btn-primary" 
                  onClick={handleViewCombined}
                  style={{ padding: '8px 12px', fontSize: '13px', marginBottom: '12px', width: '100%' }}
                >
                  📊 Analyze Combined ({checkedPaperIds.length})
                </button>
              )}
              {history.map(item => (
                <button
                  key={item.id}
                  className={`history-item ${activeUploadId === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveUploadId(item.id);
                    setSyllabusComparePapers([item.id]);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', flex: 1, overflow: 'hidden' }}>
                    <input
                      type="checkbox"
                      checked={checkedPaperIds.includes(item.id)}
                      onChange={(e) => {
                        e.stopPropagation();
                        handleCheckboxChange(item.id);
                      }}
                      style={{ marginRight: '10px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                    />
                    <div className="history-info">
                      <span className="history-subject">{item.subject}</span>
                      <span className="history-filename">{item.file_name}</span>
                      <span className="history-date">
                        {new Date(item.uploaded_at).toLocaleDateString(undefined, { 
                          month: 'short', 
                          day: 'numeric', 
                          year: 'numeric' 
                        })}
                      </span>
                    </div>
                  </div>
                  <button 
                    className="delete-btn" 
                    onClick={(e) => handleDeletePaper(e, item.id)}
                    disabled={isDeleting}
                    title="Delete record"
                  >
                    <Trash2 size={14} />
                  </button>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="user-details">
              <span className="user-name">{user?.name || 'User'}</span>
              <span className="user-email">{user?.email || ''}</span>
            </div>
          </div>
          <button className="logout-button" onClick={onLogout}>
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div className="header-title">
            {activeUploadId !== null && activeUploadId !== undefined && selectedUploadData ? (
              <>
                <h1>{selectedUploadData.upload.subject} Analysis</h1>
                <p>Analyzing: {selectedUploadData.upload.file_name} • {selectedUploadData.upload.total_questions} questions</p>
              </>
            ) : (
              <>
                <h1>Paper Upload Panel</h1>
                <p>Provide a past paper to classify questions and generate analytics.</p>
              </>
            )}
          </div>
          <div className="header-actions">
            {selectedUploadData && (
              <button className="btn-secondary" onClick={() => {
                setActiveUploadId(null);
                setSelectedUploadData(null);
              }}>
                <Plus size={16} />
                Upload New Paper
              </button>
            )}
          </div>
        </header>

        <div className="dashboard-body">
          {isUploading ? (
            <div className="loading-panel glass-panel animate-fade-in" style={{ padding: '30px', maxWidth: '600px', margin: '0 auto' }}>
              <Loader2 className="spinner animate-spin" size={48} color="var(--primary)" style={{ margin: '0 auto 20px auto', display: 'block' }} />
              <h3 className="loading-title">Analyzing Question Papers</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '24px' }}>
                Running OCR and ML models on selected documents...
              </p>
              
              <div className="checklist-container" style={{ display: 'flex', flexDirection: 'column', gap: '12px', textAlign: 'left' }}>
                {uploadProgressList.map((item, idx) => (
                  <div key={idx} className={`checklist-item ${item.status}`} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px',
                    borderRadius: '8px',
                    background: item.status === 'uploading' ? 'rgba(99, 102, 241, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid',
                    borderColor: item.status === 'uploading' ? 'var(--primary)' : 'var(--border-light)'
                  }}>
                    {item.status === 'success' && <CheckCircle size={18} color="var(--accent)" />}
                    {item.status === 'error' && <AlertCircle size={18} color="#ef4444" />}
                    {item.status === 'uploading' && <Loader2 size={18} className="spinner animate-spin" color="var(--primary)" />}
                    {item.status === 'pending' && <HelpCircle size={18} color="var(--text-muted)" />}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '14px', fontWeight: item.status === 'uploading' ? '600' : '400', color: item.status === 'error' ? '#ef4444' : 'var(--text-main)' }}>
                        {item.name}
                      </span>
                      {item.status === 'error' && (
                        <span style={{ fontSize: '12px', color: '#ef4444' }}>{item.errorMsg}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (activeUploadId === null || activeUploadId === undefined || !selectedUploadData) ? (
            <div className="upload-panel glass-panel animate-fade-in">
              <div className="upload-header">
                <h2>Upload Past Exam Papers</h2>
                <p>Upload one or more question paper PDFs or scanned images to identify frequently asked topics.</p>
              </div>

              <form onSubmit={handleUploadSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="subject-input">Subject / Course Name</label>
                  <div className="input-wrapper">
                    <FileText className="input-icon" size={18} />
                    <input
                      type="text"
                      id="subject-input"
                      className="form-input"
                      placeholder="e.g., Database Management Systems, Machine Learning"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div 
                  className={`dropzone ${dragActive ? 'drag-active' : ''}`}
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById('paper-file-picker').click()}
                  style={{ minHeight: '160px' }}
                >
                  <input
                    type="file"
                    id="paper-file-picker"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                    accept=".pdf,.png,.jpg,.jpeg"
                    multiple
                  />
                  
                  <div className="dropzone-icon">
                    <UploadCloud size={32} />
                  </div>
                  <div className="dropzone-text">
                    <p>Drag & drop past papers here or click to browse</p>
                    <span>Supports PDF, PNG, JPG (Max 10MB per file)</span>
                  </div>
                </div>

                {selectedFiles.length > 0 && (
                  <div className="selected-files-container" style={{ textAlign: 'left' }}>
                    <h4 style={{ fontFamily: 'var(--heading-font)', fontSize: '14px', fontWeight: '600', marginBottom: '10px' }}>
                      Selected Files ({selectedFiles.length})
                    </h4>
                    <div className="selected-files-list" style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto' }}>
                      {selectedFiles.map((file, index) => (
                        <div key={index} className="file-selected-card" style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid var(--border-light)',
                          padding: '10px 14px',
                          borderRadius: '8px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                            <FileCheck size={18} color="var(--primary)" />
                            <span className="file-selected-name" style={{
                              fontSize: '13px',
                              fontWeight: '500',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              maxWidth: '300px'
                            }}>{file.name}</span>
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                            </span>
                          </div>
                          <button 
                            type="button" 
                            className="remove-file-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveFile(index);
                            }}
                            style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button type="submit" className="btn-primary" style={{ marginTop: '10px' }} disabled={selectedFiles.length === 0}>
                  Analyze {selectedFiles.length > 0 ? selectedFiles.length : ''} Exam Paper{selectedFiles.length > 1 ? 's' : ''}
                </button>
              </form>
            </div>
          ) : (
            <div className="analysis-layout">
              <nav className="tabs-nav">
                <button 
                  className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                  onClick={() => setActiveTab('overview')}
                >
                  <BarIcon size={16} />
                  Stats Dashboard
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'questions' ? 'active' : ''}`}
                  onClick={() => setActiveTab('questions')}
                >
                  <FileText size={16} />
                  Extracted Questions
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'chatbot' ? 'active' : ''}`}
                  onClick={() => setActiveTab('chatbot')}
                >
                  <MessageSquare size={16} />
                  AI Study Partner
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'syllabus' ? 'active' : ''}`}
                  onClick={() => setActiveTab('syllabus')}
                >
                  <FileCheck size={16} />
                  Syllabus Check
                </button>
              </nav>

              {activeTab === 'overview' && (
                <>
                  <div className="metrics-grid">
                    <div className="metric-card glass-panel">
                      <div className="metric-icon-wrapper">
                        <FileText size={20} />
                      </div>
                      <div className="metric-info">
                        <span className="metric-value">{selectedUploadData.upload.total_questions}</span>
                        <span className="metric-label">Extracted Questions</span>
                      </div>
                    </div>

                    <div className="metric-card glass-panel">
                      <div className="metric-icon-wrapper">
                        <Sparkles size={20} />
                      </div>
                      <div className="metric-info">
                        <span className="metric-value" style={{ fontSize: '18px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }}>
                          {selectedUploadData.weightages[0]?.topic || 'None'}
                        </span>
                        <span className="metric-label">Top Weightage Topic</span>
                      </div>
                    </div>

                    <div className="metric-card glass-panel">
                      <div className="metric-icon-wrapper">
                        <TrendingUp size={20} />
                      </div>
                      <div className="metric-info">
                        <span className="metric-value">
                          {selectedUploadData.weightages[0] ? `${selectedUploadData.weightages[0].percentage}%` : '0%'}
                        </span>
                        <span className="metric-label">Max Topic Share</span>
                      </div>
                    </div>
                  </div>

                  <div className="charts-grid">
                    <div className="chart-card glass-panel">
                      <h3 className="chart-title">Topic Frequencies</h3>
                      <div style={{ width: '100%', height: 300 }}>
                        <ResponsiveContainer>
                          <BarChart data={selectedUploadData.weightages} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <XAxis dataKey="topic" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--border-light)' }} />
                            <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--border-light)' }} />
                            <Tooltip contentStyle={{ background: '#0d111c', border: '1px solid var(--border-light)', borderRadius: 8 }} />
                            <Bar dataKey="frequency" fill="var(--primary)" radius={[4, 4, 0, 0]} barSize={36}>
                              {selectedUploadData.weightages.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="chart-card glass-panel">
                      <h3 className="chart-title">Weightage Percentage</h3>
                      <div style={{ width: '100%', height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <ResponsiveContainer>
                          <RechartsPieChart>
                            <Pie
                              data={selectedUploadData.weightages}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={85}
                              paddingAngle={2}
                              dataKey="percentage"
                              nameKey="topic"
                            >
                              {selectedUploadData.weightages.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip contentStyle={{ background: '#0d111c', border: '1px solid var(--border-light)', borderRadius: 8 }} formatter={(value) => `${value}%`} />
                          </RechartsPieChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                  {activeUploadId === 0 && (
                    <div className="chart-card glass-panel" style={{ marginTop: '24px', gridColumn: 'span 2', minHeight: 'auto' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <h3 className="chart-title" style={{ margin: 0 }}>Cross-Paper Repeated Topics</h3>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Topics appearing in more than 1 question paper</span>
                      </div>
                      <div className="table-container">
                        <table className="questions-table">
                          <thead>
                            <tr>
                              <th>Topic</th>
                              <th>Paper Occurrence</th>
                              <th>Total Frequency</th>
                              <th>Weightage</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedUploadData.weightages.filter(w => w.paper_count > 1).length === 0 ? (
                              <tr>
                                <td colSpan="5" style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                                  No topics appeared in multiple papers.
                                </td>
                              </tr>
                            ) : (
                              selectedUploadData.weightages.filter(w => w.paper_count > 1).map((w, idx) => (
                                <tr key={idx}>
                                  <td style={{ fontWeight: '600' }}><span className="topic-tag">{w.topic}</span></td>
                                  <td><strong>{w.paper_count}</strong> out of {w.total_papers} papers</td>
                                  <td>{w.frequency} questions</td>
                                  <td>{w.percentage}%</td>
                                  <td>
                                    <button 
                                      className="btn-secondary" 
                                      style={{ padding: '4px 10px', fontSize: '11px' }}
                                      onClick={() => {
                                        setSelectedTopicFilter(w.topic);
                                        setActiveTab('questions');
                                      }}
                                    >
                                      🔍 View Questions
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'questions' && (
                <div className="questions-card glass-panel">
                  <div className="questions-header">
                    <div className="search-input-wrapper">
                      <Search className="input-icon" size={16} />
                      <input
                        type="text"
                        className="search-input"
                        placeholder="Search questions..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '13px', color: 'var(--text-muted)', fontFamily: 'var(--heading-font)' }}>Topic:</span>
                      <select 
                        value={selectedTopicFilter}
                        onChange={(e) => setSelectedTopicFilter(e.target.value)}
                        style={{
                          background: 'rgba(10, 12, 22, 0.6)',
                          border: '1px solid var(--border-light)',
                          color: '#fff',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          outline: 'none',
                          fontSize: '13px'
                        }}
                      >
                        {uniqueTopicsInPaper.map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="table-container">
                    <table className="questions-table">
                      <thead>
                        <tr>
                          <th style={{ width: '8%' }}>#</th>
                          <th style={{ width: '60%' }}>Question Description</th>
                          <th style={{ width: '22%' }}>Predicted Topic</th>
                          <th style={{ width: '10%' }}>Match Confidence</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredQuestions.length === 0 ? (
                          <tr>
                            <td colSpan="4" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                              No questions match your search filters.
                            </td>
                          </tr>
                        ) : (
                          filteredQuestions.map((q, index) => (
                            <tr key={index}>
                              <td style={{ fontWeight: '600', color: 'var(--text-muted)' }}>{index + 1}</td>
                              <td className="question-text-col">{q.question_text}</td>
                              <td>
                                <span className="topic-tag">{q.predicted_topic}</span>
                              </td>
                              <td>
                                <div className="confidence-badge">
                                  <span style={{
                                    width: '8px',
                                    height: '8px',
                                    borderRadius: '50%',
                                    backgroundColor: q.confidence > 0.85 ? 'var(--accent)' : q.confidence > 0.6 ? '#f59e0b' : '#ef4444',
                                    display: 'inline-block'
                                  }}></span>
                                  {Math.round(q.confidence * 100)}%
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'chatbot' && (
                <div className="chatbot-container glass-panel">
                  <div className="chat-panel">
                    <div className="chat-header">
                      <div className="chat-header-icon">
                        <MessageSquare size={18} />
                      </div>
                      <div className="chat-header-info">
                        <h3>AI Study Assistant</h3>
                        <span>Ready to assist on {selectedUploadData.upload.subject}</span>
                      </div>
                    </div>

                    <div className="messages-list">
                      {chatMessages.map((msg, index) => (
                        <div key={index} className={`chat-message ${msg.sender}`}>
                          <div className="chat-avatar">
                            {msg.sender === 'user' ? 'U' : 'AI'}
                          </div>
                          <div className="message-bubble">
                            {msg.response.split('\n').map((line, lIdx) => {
                              if (line.startsWith('### ')) {
                                return <h4 key={lIdx}>{line.replace('### ', '')}</h4>;
                              }
                              if (line.startsWith('#### ')) {
                                return <h5 key={lIdx}>{line.replace('#### ', '')}</h5>;
                              }
                              if (line.startsWith('- ')) {
                                return <li key={lIdx} style={{ listStyleType: 'disc', marginLeft: '16px', marginBottom: '4px' }}>{line.replace('- ', '')}</li>;
                              }
                              if (line.startsWith('|') && lIdx > 0) {
                                const cells = line.split('|').filter(c => c !== '');
                                if (cells[0].includes('Phase') || cells[0].includes('Topic') || cells[0].includes('Weightage') || cells[0].includes('---') || cells[0].includes('Days') || cells[0].includes('Priority')) {
                                  if (cells[0].includes('---')) return null;
                                }
                                return (
                                  <div key={lIdx} style={{ display: 'grid', gridTemplateColumns: '90px 130px 60px 220px 1fr', gap: '8px', fontSize: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)', padding: '6px 0' }}>
                                    {cells.map((cell, cIdx) => (
                                      <span key={cIdx} style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{cell.trim().replace('<br>', ' ')}</span>
                                    ))}
                                  </div>
                                );
                              }
                              return <p key={lIdx} style={{ margin: '0 0 6px 0' }}>{line}</p>;
                            })}
                            <span style={{ fontSize: '9px', color: 'var(--text-muted)', display: 'block', marginTop: '6px', textAlign: msg.sender === 'user' ? 'right' : 'left' }}>
                              {msg.timestamp}
                            </span>
                          </div>
                        </div>
                      ))}
                      <div ref={chatBottomRef} />
                    </div>

                    <div className="quick-actions-bar">
                      <button className="quick-action-pill" onClick={() => triggerChatQuickAction("Create a study plan")}>
                        📅 Create Study Plan
                      </button>
                      <button className="quick-action-pill" onClick={() => triggerChatQuickAction("Predict future topics")}>
                        🔮 Predict Exam Topics
                      </button>
                      <button className="quick-action-pill" onClick={() => triggerChatQuickAction("Most important topics")}>
                        📊 Show Weightages
                      </button>
                    </div>

                    <form id="chat-form" onSubmit={handleChatSubmit} className="chat-input-wrapper">
                      <input
                        type="text"
                        className="chat-input"
                        placeholder="Ask anything about the exam papers..."
                        value={currentChatMessage}
                        onChange={(e) => setCurrentChatMessage(e.target.value)}
                        disabled={isSendingChat}
                      />
                      <button type="submit" className="chat-send-btn" disabled={!currentChatMessage.trim() || isSendingChat}>
                        {isSendingChat ? <Loader2 className="spinner animate-spin" size={16} /> : <Send size={16} />}
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {activeTab === 'syllabus' && (
                <div className="syllabus-card glass-panel">
                  <div style={{ marginBottom: '24px' }}>
                    <h3 style={{ fontFamily: 'var(--heading-font)', fontSize: '18px', fontWeight: '700', marginBottom: '8px' }}>Syllabus Coverage Audit</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                      Upload your official syllabus PDF and select the question papers you wish to audit. The system will find topic overlaps and list missing syllabus areas that you should prepare for.
                    </p>
                  </div>

                  <form onSubmit={handleSyllabusCompareSubmit}>
                    <div className="form-group">
                      <label className="form-label">Select Papers to Audit Against</label>
                      <div className="papers-checkbox-grid">
                        {history.map(item => (
                          <label key={item.id} className="paper-checkbox-item">
                            <input
                              type="checkbox"
                              checked={syllabusComparePapers.includes(item.id)}
                              onChange={() => handleSyllabusPaperCheckboxChange(item.id)}
                            />
                            <span>{item.subject} ({item.file_name})</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: '24px' }}>
                      <label className="form-label">Syllabus PDF File</label>
                      <div 
                        className="syllabus-upload-box"
                        onClick={() => document.getElementById('syllabus-file-picker').click()}
                      >
                        <input
                          type="file"
                          id="syllabus-file-picker"
                          style={{ display: 'none' }}
                          onChange={handleSyllabusFileChange}
                          accept=".pdf"
                        />
                        {selectedSyllabusFile ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <FileCheck size={20} color="var(--accent)" />
                            <span style={{ fontWeight: '600', fontSize: '14px' }}>{selectedSyllabusFile.name}</span>
                          </div>
                        ) : (
                          <>
                            <UploadCloud size={24} color="var(--accent)" />
                            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Choose syllabus PDF file</span>
                          </>
                        )}
                      </div>
                    </div>

                    <button 
                      type="submit" 
                      className="btn-primary" 
                      style={{ width: 'auto', padding: '10px 24px' }}
                      disabled={isComparingSyllabus || syllabusComparePapers.length === 0 || !selectedSyllabusFile}
                    >
                      {isComparingSyllabus ? (
                        <>
                          <Loader2 className="spinner animate-spin" size={16} />
                          Running Audit...
                        </>
                      ) : 'Compare Syllabus & Papers'}
                    </button>
                  </form>

                  {syllabusResult && (
                    <div className="syllabus-comparison-results">
                      <div className="syllabus-grid">
                        <div className="syllabus-box covered">
                          <div className="syllabus-box-header">
                            <CheckCircle size={16} />
                            Covered Topics ({syllabusResult.covered.length})
                          </div>
                          <div className="syllabus-topic-list">
                            {syllabusResult.covered.length === 0 ? (
                              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No topics covered.</p>
                            ) : (
                              syllabusResult.covered.map(t => (
                                <span key={t} className="syllabus-topic-item">{t}</span>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="syllabus-box missing">
                          <div className="syllabus-box-header">
                            <AlertCircle size={16} />
                            Missing Topics ({syllabusResult.missing.length})
                          </div>
                          <div className="syllabus-topic-list">
                            {syllabusResult.missing.length === 0 ? (
                              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No missing topics.</p>
                            ) : (
                              syllabusResult.missing.map(t => (
                                <span key={t} className="syllabus-topic-item">{t}</span>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="syllabus-box extra">
                          <div className="syllabus-box-header">
                            <HelpCircle size={16} />
                            Past Paper Only ({syllabusResult.extra.length})
                          </div>
                          <div className="syllabus-topic-list">
                            {syllabusResult.extra.length === 0 ? (
                              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No out-of-syllabus topics.</p>
                            ) : (
                              syllabusResult.extra.map(t => (
                                <span key={t} className="syllabus-topic-item">{t}</span>
                              ))
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="syllabus-report-card">
                        <h4 style={{ fontFamily: 'var(--heading-font)', fontWeight: '700', fontSize: '15px', marginBottom: '12px', color: '#fff' }}>Detailed Audit Recommendations</h4>
                        <div className="syllabus-report-content">
                          {syllabusResult.report.split('\n').map((line, index) => {
                            if (line.startsWith('### ')) return <h3 key={index} style={{ marginTop: '0px' }}>{line.replace('### ', '')}</h3>;
                            if (line.startsWith('#### ')) return <h4 key={index}>{line.replace('#### ', '')}</h4>;
                            if (line.startsWith('- ')) return <li key={index} style={{ listStyleType: 'circle', marginLeft: '16px', marginBottom: '4px' }}>{line.replace('- ', '')}</li>;
                            return <p key={index} style={{ margin: '0 0 6px 0' }}>{line}</p>;
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
