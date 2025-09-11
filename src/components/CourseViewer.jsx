"use client";

import { useEffect, useState } from "react";
import StreamViewer from "./StreamViewer";
import { uploadCertificateToIPFS } from "@/utils/upload";
import { getCertificate } from "@/utils/certificate";

const CourseViewer = ({ link, courseId }) => {
  const [courseData, setCourseData] = useState(null);
  const [selectedUrl, setSelectedUrl] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [certificateLink, setCertificateLink] = useState(null);
  const [userData, setUserData] = useState(null);
  const [passed, setPassed] = useState(false);

  // New state for hierarchical navigation
  const [expandedFolders, setExpandedFolders] = useState(new Set());
  const [fileStructure, setFileStructure] = useState({});

  const handleIssueCertificate = async () => {
    const courseName = courseData.name || "Untitled Course";

    const res = await uploadCertificateToIPFS(userData, courseData, courseId);

    if (res.success) {
      setCertificateLink(res.ipfsLink);
    } else {
      alert("❌ Failed to issue certificate: " + res.message);
    }
  };

  // Function to build hierarchical file structure
  const buildFileStructure = (files) => {
    const structure = {};

    files.forEach(file => {
      const pathParts = file.displayPath.split('/').filter(part => part !== '');
      let current = structure;

      // Build nested structure
      for (let i = 0; i < pathParts.length; i++) {
        const part = pathParts[i];

        if (i === pathParts.length - 1) {
          // This is the file
          if (!current._files) current._files = [];
          current._files.push(file);
        } else {
          // This is a folder
          if (!current[part]) {
            current[part] = {};
          }
          current = current[part];
        }
      }
    });

    return structure;
  };

  // Toggle folder expansion
  const toggleFolder = (folderPath) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(folderPath)) {
      newExpanded.delete(folderPath);
    } else {
      newExpanded.add(folderPath);
    }
    setExpandedFolders(newExpanded);
  };

  // Get file icon
  const getFileIcon = (fileName) => {
    const ext = fileName.toLowerCase();
    if (ext.endsWith('.pdf')) return '📄';
    if (ext.endsWith('.mp4') || ext.endsWith('.avi') || ext.endsWith('.mov') || ext.endsWith('.mkv')) return '🎥';
    if (ext.endsWith('.mp3') || ext.endsWith('.wav') || ext.endsWith('.ogg')) return '🎧';
    if (ext.endsWith('.jpg') || ext.endsWith('.png') || ext.endsWith('.gif') || ext.endsWith('.webp')) return '🖼️';
    if (ext.endsWith('.txt') || ext.endsWith('.md')) return '📝';
    if (ext.endsWith('.zip') || ext.endsWith('.rar')) return '📦';
    if (ext.endsWith('.js') || ext.endsWith('.ts') || ext.endsWith('.py')) return '💻';
    return '📄';
  };

  // Render file tree recursively
  const renderFileTree = (structure, currentPath = '', level = 0) => {
    const items = [];

    // Render folders first
    Object.keys(structure).forEach(key => {
      if (key === '_files') return;

      const folderPath = currentPath + '/' + key;
      const isExpanded = expandedFolders.has(folderPath);

      items.push(
        <div key={folderPath} className="mb-1">
          <button
            onClick={() => toggleFolder(folderPath)}
            className={`w-full px-3 py-2 text-left rounded-lg transition-all duration-200 flex items-center hover:bg-blue-50 group ${level > 0 ? 'ml-4' : ''
              }`}
            style={{ paddingLeft: `${12 + (level * 16)}px` }}
          >
            <span className={`mr-2 text-sm transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''
              }`}>
              ▶️
            </span>
            <span className="mr-2">📁</span>
            <span className="font-medium text-gray-700 group-hover:text-blue-700">
              {key}
            </span>
            <span className="ml-auto text-xs text-gray-400">
              {Object.keys(structure[key]).filter(k => k !== '_files').length +
                (structure[key]._files?.length || 0)} items
            </span>
          </button>

          {isExpanded && (
            <div className="mt-1">
              {renderFileTree(structure[key], folderPath, level + 1)}
            </div>
          )}
        </div>
      );
    });

    // Render files
    if (structure._files) {
      structure._files.forEach(file => {
        items.push(
          <button
            key={file.displayPath + file.originalName}
            onClick={() => handleSelect(file.ipfsLink, file.displayPath, file.originalName)}
            className={`w-full px-3 py-2 text-left rounded-lg transition-all duration-200 flex items-center mb-1 ${selectedUrl && file.originalName === selectedFile
              ? "bg-gradient-to-r from-blue-100 to-indigo-100 border-l-4 border-blue-500 text-blue-800 shadow-sm"
              : "bg-white hover:bg-gray-50 border border-gray-100 hover:border-gray-200 hover:shadow-sm"
              }`}
            style={{ paddingLeft: `${20 + (level * 16)}px` }}
          >
            <span className="mr-3 text-lg">
              {getFileIcon(file.originalName)}
            </span>
            <div className="flex-1 min-w-0">
              <span className="font-medium truncate block">
                {file.displayPath?.split("/").pop() || file.originalName}
              </span>
              {file.originalName !== (file.displayPath?.split("/").pop() || file.originalName) && (
                <span className="text-xs text-gray-500 truncate block">
                  {file.originalName}
                </span>
              )}
            </div>
          </button>
        );
      });
    }

    return items;
  };

  useEffect(() => {
    const fetchData = async () => {
      console.log("Fetching course data from:", link);
      const res = await fetch(link);
      const json = await res.json();
      setCourseData(json);

      // Build hierarchical structure
      const structure = buildFileStructure(json.files);
      setFileStructure(structure);
    };

    const checkCertificate = async () => {
      const cert = await getCertificate(courseId);
      if (cert.success) {
        setCertificateLink(cert.certificateURL);
      }
    };

    const storedUser = localStorage.getItem("userData");
    setUserData(JSON.parse(storedUser));

    fetchData();
    checkCertificate();
  }, [link, courseId]);

  const handleSelect = (ipfsLink, displayPath, fileName) => {
    const startPath = displayPath.substring(displayPath.indexOf("/"));
    setSelectedUrl(ipfsLink + "/" + startPath);
    setSelectedFile(fileName);
  };

  if (!courseData)
    return (
      <div className="flex items-center justify-center p-12 min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="relative w-20 h-20 mx-auto mb-6">
            <div className="absolute inset-0 border-4 border-blue-200 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
            <div className="absolute inset-2 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-2xl">📚</span>
            </div>
          </div>
          <h3 className="text-xl font-semibold text-gray-800 mb-2">Loading Course</h3>
          <p className="text-gray-600">Preparing your learning materials...</p>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      <div className="container mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            {courseData.name || 'Course Materials'}
          </h1>
          <p className="text-gray-600 mt-1">
            {courseData.files?.length || 0} files available
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Enhanced Sidebar Navigation */}
          <div className="w-full lg:w-80 bg-white rounded-2xl shadow-xl border border-gray-100">
            <div className="p-6 border-b border-gray-100">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-gray-800 flex items-center">
                  <span className="mr-2">📚</span>
                  Course Content
                </h3>
                <div className="text-sm text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                  {courseData.files?.length || 0}
                </div>
              </div>
            </div>

            <div className="p-4">
              <div className="max-h-[70vh] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
                {Object.keys(fileStructure).length > 0 ? (
                  <div className="space-y-1">
                    {renderFileTree(fileStructure)}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <span className="text-4xl mb-2 block">📁</span>
                    <p>No files found</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Enhanced Content Viewer */}
          <div className="flex-1">
            <div className="bg-white shadow-xl rounded-2xl border border-gray-100 overflow-hidden">
              {selectedFile && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4 border-b border-gray-100">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-gray-800 flex items-center">
                      <span className="mr-3 text-xl">
                        {getFileIcon(selectedFile)}
                      </span>
                      <div>
                        <div className="text-lg">{selectedFile}</div>
                        <div className="text-sm text-gray-600">Course Material</div>
                      </div>
                    </h4>
                    <div className="text-sm text-gray-500 bg-white px-3 py-1 rounded-full">
                      Now Viewing
                    </div>
                  </div>
                </div>
              )}

              <div className="relative min-h-[60vh]">
                {selectedUrl ? (
                  <div className="h-full">
                    <StreamViewer link={selectedUrl} setPassed={setPassed} />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-96 text-center p-12">
                    <div className="text-8xl mb-6 animate-bounce">🎯</div>
                    <h3 className="text-2xl font-semibold text-gray-700 mb-2">
                      Ready to Learn?
                    </h3>
                    <p className="text-gray-600 text-lg mb-4">
                      Select a file from the sidebar to begin your journey
                    </p>
                    <div className="flex items-center text-gray-400">
                      <span className="mr-2">👈</span>
                      <span>Browse course materials on the left</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Enhanced Certificate Section */}
              <div className="p-6 bg-gradient-to-r from-gray-50 to-blue-50 border-t border-gray-100">
                {!certificateLink ? (
                  passed && <div className="text-center">
                    <div className="mb-4">
                      <span className="text-4xl mb-2 block">🎓</span>
                      <h3 className="text-lg font-semibold text-gray-800 mb-2">
                        Ready for Your Certificate?
                      </h3>
                      <p className="text-gray-600 text-sm mb-4">
                        Complete your learning journey and claim your achievement
                      </p>
                    </div>
                    <button
                      onClick={handleIssueCertificate}
                      className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 flex items-center mx-auto"
                    >
                      <span className="mr-2">🏆</span>
                      Issue Certificate
                    </button>
                  </div>
                ) : (
                  <div className="text-center">
                    <div className="mb-4">
                      <span className="text-4xl mb-2 block">✨</span>
                      <h3 className="text-lg font-semibold text-green-700 mb-2">
                        Congratulations!
                      </h3>
                      <p className="text-green-600 mb-4">
                        Your certificate has been successfully issued and stored on IPFS
                      </p>
                    </div>
                    <a
                      href={certificateLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                    >
                      <span className="mr-2">🔗</span>
                      View Certificate
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseViewer;