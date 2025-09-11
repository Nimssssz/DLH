import { issueCertificate } from "./course_marketplace";

export const uploadToIPFS = async (
  files,
  name,
  price,
  directoryName,
  fileRenames = {},
  description = "",
  category = "",
  language = "",
  tags = [],
  image = null,
  userData
) => {
  try {
    // Upload each file individually
    const uploadedFiles = [];
    let imageUrl = null;

    // Upload thumbnail image first if provided
    if (image) {
      const imageFormData = new FormData();
      imageFormData.append("file", image);

      const imageResponse = await fetch("/api/upload-single", {
        method: "POST",
        body: imageFormData,
      });

      const imageData = await imageResponse.json();
      if (imageData.success) {
        imageUrl = imageData.ipfsLink;
      }
    }

    // Upload each file individually
    for (const file of files) {
      const fileFormData = new FormData();
      fileFormData.append("file", file);

      const response = await fetch("/api/upload-single", {
        method: "POST",
        body: fileFormData,
      });

      const data = await response.json();
      if (!data.success) {
        throw new Error(`Failed to upload ${file.name}: ${data.message}`);
      }

      const originalPath = file.webkitRelativePath || file.name;
      let displayPath = originalPath;

      // Apply directory rename
      if (directoryName && file.webkitRelativePath) {
        const pathParts = file.webkitRelativePath.split("/");
        if (pathParts.length > 1) {
          pathParts[0] = directoryName;
          displayPath = pathParts.join("/");
        }
      }

      // Apply file rename
      if (fileRenames[originalPath]) {
        if (file.webkitRelativePath) {
          const pathParts = displayPath.split("/");
          pathParts[pathParts.length - 1] = fileRenames[originalPath];
          displayPath = pathParts.join("/");
        } else {
          displayPath = fileRenames[originalPath];
        }
      }

      uploadedFiles.push({
        originalName: file.name,
        originalPath: originalPath,
        displayPath: displayPath,
        size: file.size,
        type: file.type,
        lastModified: file.lastModified,
        ipfsHash: data.ipfsHash,
        ipfsLink: data.ipfsLink
      });
    }

    // Create metadata JSON with individual file links
    const jsonData = JSON.stringify({
      name: name,
      description: description,
      instructor: userData.name,
      instructorAddress: userData.address,
      category: category,
      language: language,
      tags: tags,
      price: price,
      image: imageUrl,
      files: uploadedFiles,
      totalFiles: uploadedFiles.length,
      createdAt: new Date().toISOString(),
    });

    const jsonBlob = new Blob([jsonData], { type: "application/json" });
    const jsonFile = new File([jsonBlob], "metadata.json");
    const jsonFormData = new FormData();
    jsonFormData.append("file", jsonFile);

    // Upload JSON Metadata to Pinata
    const jsonResponse = await fetch("/api/upload-single", {
      method: "POST",
      body: jsonFormData,
    });

    const jsonResult = await jsonResponse.json();
    if (!jsonResult.success) {
      return { success: false, message: jsonResult.message };
    }

    return {
      success: true,
      ipfsLink: jsonResult.ipfsLink,
      metadataHash: jsonResult.ipfsHash
    };
  } catch (error) {
    console.error("Upload error:", error);
    return { success: false, message: "Upload failed: " + error.message };
  }
};


export const uploadCertificateToIPFS = async (userData, courseData, courseId) => {
  try {
    const res = await fetch("/api/upload/certificate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userData, course: {
          name: courseData.name,
          courseId: courseId,
          instructor: courseData.instructor,
          instructorAddress: courseData.instructorAddress,
        }
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || "Upload failed");
    }

    await issueCertificate(courseId, data.ipfsLink, data.certificateId);

    return data
  } catch (err) {
    console.error("Certificate Upload Error:", err);
    return { success: false, message: err.message };
  }
};
