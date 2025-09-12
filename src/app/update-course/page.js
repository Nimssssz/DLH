"use client";

import { useState, useRef, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Sidebar } from "@/components/Sidebar/sidebar";
import { getCourseLinkById, updateCoursePrice, updateCourseLink } from "@/utils/course_marketplace";
import { uploadMetadataToIPFS } from "@/utils/upload";
import { ChevronRight, ChevronDown, File, Folder, Plus, Trash2, Save, X } from "lucide-react";

export default function ModifyCourse() {
    const searchParams = useSearchParams();
    const courseId = searchParams.get("courseId");

    const [metadata, setMetadata] = useState(null);
    const [originalPrice, setOriginalPrice] = useState("");
    const [newPrice, setNewPrice] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [status, setStatus] = useState("");
    const [expandedFolders, setExpandedFolders] = useState(new Set());
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [showAddFileModal, setShowAddFileModal] = useState(false);
    const [showAddFolderModal, setShowAddFolderModal] = useState(false);
    const [newFolderPath, setNewFolderPath] = useState("");
    const [newFolderName, setNewFolderName] = useState("");
    const [hasChanges, setHasChanges] = useState(false);
    const [pendingFiles, setPendingFiles] = useState([]);
    const [userData, setUserData] = useState(null);

    const fileInputRef = useRef(null);

    useEffect(() => {
        // Get user data
        const user = localStorage.getItem("userData");
        if (user) {
            setUserData(JSON.parse(user));
        }

        if (courseId) {
            loadCourseMetadata();
        }
    }, [courseId]);

    const loadCourseMetadata = async () => {
        try {
            setIsLoading(true);
            setStatus("Loading course metadata...");

            const link = await getCourseLinkById(courseId);

            if (link) {
                const res = await fetch(link);
                const json = await res.json();

                setMetadata(json);
                setOriginalPrice(json.price);
                setNewPrice(json.price);
                setStatus("Course loaded successfully!");
            } else {
                setStatus("Failed to load course metadata");
            }
        } catch (error) {
            console.error("Error loading course:", error);
            setStatus(`Error: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    // Upload files to IPFS
    const uploadFilesToIPFS = async (files) => {
        const uploadedFiles = [];

        for (const pending of files) {
            let file = pending.file;
            const fileFormData = new FormData();
            fileFormData.append("file", file);
            
            const response = await fetch("/api/upload-single", {
                method: "POST",
                body: fileFormData,
            });
            // console.log(pendingFiles[0]);

            const data = await response.json();
            if (!data.success) {
                throw new Error(`Failed to upload ${file.name}: ${data.message}`);
            }

            // Create file path based on folder structure or file name
            const displayPath = file.webkitRelativePath ||
                (newFolderPath ? `${newFolderPath}/${file.name}` : `${metadata.name}/${file.name}`);

            uploadedFiles.push({
                originalName: file.name,
                originalPath: file.webkitRelativePath || file.name,
                displayPath: displayPath,
                size: file.size,
                type: file.type,
                lastModified: file.lastModified,
                ipfsHash: data.ipfsHash,
                ipfsLink: data.ipfsLink
            });
        }

        return uploadedFiles;
    };

    // Build hierarchical structure from flat file list
    const buildHierarchy = (files) => {
        const hierarchy = {};

        [...files, ...pendingFiles].forEach(file => {
            const parts = (file.displayPath || file.name).split('/');
            let current = hierarchy;

            for (let i = 0; i < parts.length - 1; i++) {
                const part = parts[i];
                if (!current[part]) {
                    current[part] = { type: 'folder', children: {}, files: [] };
                }
                current = current[part].children;
            }

            const fileName = parts[parts.length - 1];
            if (!current[fileName]) {
                current[fileName] = {
                    type: 'file',
                    data: file,
                    isPending: !file.ipfsHash // Mark as pending if no IPFS hash
                };
            }
        });

        return hierarchy;
    };

    const toggleFolder = (path) => {
        const newExpanded = new Set(expandedFolders);
        if (newExpanded.has(path)) {
            newExpanded.delete(path);
        } else {
            newExpanded.add(path);
        }
        setExpandedFolders(newExpanded);
    };

    const toggleFileSelection = (file) => {
        const isSelected = selectedFiles.some(f =>
            (f.ipfsHash && f.ipfsHash === file.ipfsHash) ||
            (f.name && f.name === file.name)
        );

        if (isSelected) {
            setSelectedFiles(selectedFiles.filter(f =>
                !((f.ipfsHash && f.ipfsHash === file.ipfsHash) ||
                    (f.name && f.name === file.name))
            ));
        } else {
            setSelectedFiles([...selectedFiles, file]);
        }
    };

    const deleteSelectedFiles = () => {
        if (selectedFiles.length === 0) return;

        // Remove from existing files
        const updatedFiles = metadata.files.filter(file =>
            !selectedFiles.some(selected => selected.ipfsHash === file.ipfsHash)
        );

        // Remove from pending files
        const updatedPendingFiles = pendingFiles.filter(file =>
            !selectedFiles.some(selected => selected.name === file.name)
        );

        setMetadata({
            ...metadata,
            files: updatedFiles,
            totalFiles: updatedFiles.length
        });

        setPendingFiles(updatedPendingFiles);
        setSelectedFiles([]);
        setHasChanges(true);
        setStatus(`Deleted ${selectedFiles.length} file(s)`);
    };

    const handleAddFiles = (e) => {
        const files = Array.from(e.target.files);

        // Add files to pending list with display paths
        const newPendingFiles = files.map(file => ({
            file,
            displayPath: file.webkitRelativePath ||
                (newFolderPath ? `${newFolderPath}/${file.name}` : `${metadata.name}/${file.name}`)
        }));

        setPendingFiles([...pendingFiles, ...newPendingFiles]);
        setHasChanges(true);
        setStatus(`Added ${files.length} file(s) to pending list`);

        setShowAddFileModal(false);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleAddFolder = () => {
        if (!newFolderName.trim()) return;

        // Create a placeholder file for the folder structure
        const folderPath = newFolderPath ? `${newFolderPath}/${newFolderName}` : newFolderName;

        setNewFolderName("");
        setNewFolderPath("");
        setShowAddFolderModal(false);
        setHasChanges(true);
        setStatus(`Folder "${newFolderName}" structure created`);
    };

    const handlePriceChange = (e) => {
        setNewPrice(e.target.value);
        setHasChanges(originalPrice !== e.target.value || pendingFiles.length > 0);
    };

    const saveChanges = async () => {
        if (!hasChanges) return;

        try {
            setIsLoading(true);

            // Step 1: Update price on blockchain if changed
            if (originalPrice !== newPrice) {
                setStatus("Updating price on blockchain...");
                await updateCoursePrice(courseId, newPrice);
            }

            let updatedFiles = [...metadata.files];

            // Step 2: Upload new files to IPFS if there are pending files
            if (pendingFiles.length > 0) {
                setStatus(`Uploading ${pendingFiles.length} new files to IPFS...`);
                const uploadedFiles = await uploadFilesToIPFS(pendingFiles);
                updatedFiles = [...updatedFiles, ...uploadedFiles];
                setPendingFiles([]); // Clear pending files
            }

            // Step 3: Update metadata with new files and price
            const updatedMetadata = {
                ...metadata,
                price: newPrice,
                files: updatedFiles,
                totalFiles: updatedFiles.length,
                updatedAt: new Date().toISOString()
            };

            // Step 4: Upload updated metadata to IPFS
            setStatus("Updating metadata on IPFS...");
            const newMetadataLink = await uploadMetadataToIPFS(updatedMetadata);

            // Step 5: Update course link on blockchain
            setStatus("Updating course link on blockchain...");
            await updateCourseLink(courseId, newMetadataLink);

            // Update local state
            setMetadata(updatedMetadata);
            setOriginalPrice(newPrice);
            setHasChanges(false);
            setStatus("✅ Changes saved successfully!");

        } catch (error) {
            console.error("Error saving changes:", error);
            setStatus(`❌ Error: ${error.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    const renderHierarchy = (hierarchy, path = "") => {
        return Object.entries(hierarchy).map(([name, node]) => {
            const fullPath = path ? `${path}/${name}` : name;

            if (node.type === 'folder') {
                const isExpanded = expandedFolders.has(fullPath);
                return (
                    <div key={fullPath} className="ml-4">
                        <div
                            className="flex items-center py-1 px-2 hover:bg-gray-100 rounded cursor-pointer"
                            onClick={() => toggleFolder(fullPath)}
                        >
                            {isExpanded ? (
                                <ChevronDown className="w-4 h-4 mr-1 text-gray-500" />
                            ) : (
                                <ChevronRight className="w-4 h-4 mr-1 text-gray-500" />
                            )}
                            <Folder className="w-4 h-4 mr-2 text-blue-500" />
                            <span className="text-sm font-medium">{name}</span>
                        </div>
                        {isExpanded && (
                            <div className="ml-4">
                                {renderHierarchy(node.children, fullPath)}
                            </div>
                        )}
                    </div>
                );
            } else {
                const file = node.data;
                const isPending = node.isPending;
                const isSelected = selectedFiles.some(f =>
                    (f.ipfsHash && f.ipfsHash === file.ipfsHash) ||
                    (f.name && f.name === file.name)
                );

                return (
                    <div
                        key={fullPath}
                        className={`flex items-center py-1 px-2 ml-4 hover:bg-gray-100 rounded cursor-pointer ${isSelected ? 'bg-blue-100 border-blue-200 border' : ''
                            } ${isPending ? 'bg-yellow-50' : ''}`}
                        onClick={() => toggleFileSelection(file)}
                    >
                        <File className={`w-4 h-4 mr-2 ${isPending ? 'text-orange-500' : 'text-gray-500'}`} />
                        <span className="text-sm flex-1">{name}</span>
                        {isPending && (
                            <span className="text-xs text-orange-600 mr-2">Pending</span>
                        )}
                        <span className="text-xs text-gray-400 ml-2">
                            {(file.size / 1024).toFixed(1)} KB
                        </span>
                    </div>
                );
            }
        });
    };

    if (!metadata) {
        return (
            <div className="flex min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
                <Sidebar />
                <div className="flex flex-col items-center justify-center flex-1 p-8">
                    <div className="bg-white p-10 rounded-3xl shadow-xl">
                        <div className="text-center">
                            {isLoading ? (
                                <div>
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                                    <p className="text-gray-600">Loading course data...</p>
                                </div>
                            ) : (
                                <p className="text-red-600">Failed to load course data</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const hierarchy = buildHierarchy(metadata.files);

    return (
        <div className="flex min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
            <Sidebar />
            <div className="flex-1 p-8">
                <div className="max-w-6xl mx-auto">
                    {/* Header */}
                    <div className="bg-white p-6 rounded-3xl shadow-xl mb-6 border border-gray-200">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center">
                                <span className="text-green-600 text-3xl mr-3">📚</span>
                                <div>
                                    <h1 className="text-3xl font-bold text-gray-800">
                                        Modify Course: {metadata.name}
                                    </h1>
                                    <p className="text-gray-600 mt-1">Course ID: {courseId}</p>
                                </div>
                            </div>
                            <button
                                onClick={saveChanges}
                                disabled={!hasChanges || isLoading}
                                className={`flex items-center px-6 py-3 rounded-lg font-medium transition-all duration-200 ${hasChanges && !isLoading
                                    ? 'bg-gradient-to-r from-green-500 to-green-600 text-white hover:from-green-600 hover:to-green-700 shadow-lg'
                                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                    }`}
                            >
                                <Save className="w-4 h-4 mr-2" />
                                {isLoading ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>

                        {/* Changes indicator */}
                        {hasChanges && (
                            <div className="mt-4 p-3 bg-orange-50 rounded-lg border border-orange-200">
                                <p className="text-sm text-orange-700">
                                    You have unsaved changes.
                                    {pendingFiles.length > 0 && ` ${pendingFiles.length} pending file(s).`}
                                    {originalPrice !== newPrice && ` Price changed from ${originalPrice} to ${newPrice} ETH.`}
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Price Section */}
                        <div className="lg:col-span-1">
                            <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-200">
                                <h2 className="text-xl font-bold text-gray-800 mb-4">Course Details</h2>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Current Price (ETH)
                                        </label>
                                        <input
                                            type="text"
                                            value={newPrice}
                                            onChange={handlePriceChange}
                                            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 outline-none"
                                            placeholder="Price in ETH"
                                            disabled={isLoading}
                                        />
                                        {originalPrice !== newPrice && (
                                            <p className="text-sm text-orange-600 mt-1">
                                                Original: {originalPrice} ETH
                                            </p>
                                        )}
                                    </div>

                                    <div className="border-t pt-4">
                                        <p className="text-sm text-gray-600">
                                            <span className="font-medium">Category:</span> {metadata.category}
                                        </p>
                                        <p className="text-sm text-gray-600">
                                            <span className="font-medium">Language:</span> {metadata.language}
                                        </p>
                                        <p className="text-sm text-gray-600">
                                            <span className="font-medium">Total Files:</span> {metadata.totalFiles}
                                            {pendingFiles.length > 0 && (
                                                <span className="text-orange-600"> (+{pendingFiles.length} pending)</span>
                                            )}
                                        </p>
                                        <p className="text-sm text-gray-600">
                                            <span className="font-medium">Instructor:</span> {metadata.instructor}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* File Management Section */}
                        <div className="lg:col-span-2">
                            <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-200">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-xl font-bold text-gray-800">File Management</h2>
                                    <div className="flex space-x-2">
                                        <button
                                            onClick={() => setShowAddFileModal(true)}
                                            className="flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                                            disabled={isLoading}
                                        >
                                            <Plus className="w-4 h-4 mr-2" />
                                            Add Files
                                        </button>
                                        <button
                                            onClick={() => setShowAddFolderModal(true)}
                                            className="flex items-center px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                                            disabled={isLoading}
                                        >
                                            <Folder className="w-4 h-4 mr-2" />
                                            Add Folder
                                        </button>
                                        {selectedFiles.length > 0 && (
                                            <button
                                                onClick={deleteSelectedFiles}
                                                className="flex items-center px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                                                disabled={isLoading}
                                            >
                                                <Trash2 className="w-4 h-4 mr-2" />
                                                Delete ({selectedFiles.length})
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {selectedFiles.length > 0 && (
                                    <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                                        <p className="text-sm text-blue-700">
                                            {selectedFiles.length} file(s) selected
                                        </p>
                                    </div>
                                )}

                                {pendingFiles.length > 0 && (
                                    <div className="mb-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                                        <p className="text-sm text-yellow-700">
                                            {pendingFiles.length} file(s) pending upload. Click "Save Changes" to upload to IPFS.
                                        </p>
                                    </div>
                                )}

                                <div className="max-h-96 overflow-y-auto border border-gray-200 rounded-lg p-4">
                                    {Object.keys(hierarchy).length > 0 ? (
                                        renderHierarchy(hierarchy)
                                    ) : (
                                        <p className="text-gray-500 text-center py-8">No files found</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Status Message */}
                    {status && (
                        <div className="mt-6">
                            <div
                                className={`p-4 rounded-lg text-center ${status.includes("✅")
                                    ? "bg-green-100 text-green-700"
                                    : status.includes("❌")
                                        ? "bg-red-100 text-red-700"
                                        : status.includes("⚠️")
                                            ? "bg-yellow-100 text-yellow-700"
                                            : "bg-blue-100 text-blue-700"
                                    }`}
                            >
                                {status}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Add File Modal */}
            {showAddFileModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg w-96 max-w-90vw">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold">Add Files</h3>
                            <button
                                onClick={() => setShowAddFileModal(false)}
                                className="text-gray-500 hover:text-gray-700"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Target Folder Path (optional)
                            </label>
                            <input
                                type="text"
                                value={newFolderPath}
                                onChange={(e) => setNewFolderPath(e.target.value)}
                                placeholder={`e.g., ${metadata.name}/Chapter 1`}
                                className="w-full p-2 border border-gray-300 rounded mb-3"
                            />
                        </div>

                        <input
                            type="file"
                            multiple
                            onChange={handleAddFiles}
                            ref={fileInputRef}
                            className="w-full mb-4 p-2 border border-gray-300 rounded"
                        />

                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setShowAddFileModal(false)}
                                className="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Folder Modal */}
            {showAddFolderModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg w-96 max-w-90vw">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold">Add Folder</h3>
                            <button
                                onClick={() => setShowAddFolderModal(false)}
                                className="text-gray-500 hover:text-gray-700"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Parent Path (optional)
                                </label>
                                <input
                                    type="text"
                                    value={newFolderPath}
                                    onChange={(e) => setNewFolderPath(e.target.value)}
                                    placeholder={`e.g., ${metadata.name}/Chapter 1`}
                                    className="w-full p-2 border border-gray-300 rounded"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Folder Name *
                                </label>
                                <input
                                    type="text"
                                    value={newFolderName}
                                    onChange={(e) => setNewFolderName(e.target.value)}
                                    placeholder="New Folder"
                                    className="w-full p-2 border border-gray-300 rounded"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end space-x-2 mt-6">
                            <button
                                onClick={() => setShowAddFolderModal(false)}
                                className="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddFolder}
                                disabled={!newFolderName.trim()}
                                className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-300"
                            >
                                Create Folder
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}