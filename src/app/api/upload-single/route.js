// New API endpoint for single file uploads: /api/upload-single/route.js
import { NextResponse } from "next/server";
import axios from "axios";

export async function POST(req) {
    try {
        const data = await req.formData();
        const file = data.get("file");

        if (!file) {
            return NextResponse.json({
                success: false,
                message: "No file selected",
            });
        }

        const pinataApiKey = process.env.PINATA_API_KEY;
        const pinataSecretKey = process.env.PINATA_SECRET;

        const formData = new FormData();
        const arrayBuffer = await file.arrayBuffer();
        const blob = new Blob([arrayBuffer], { type: file.type });
        formData.append("file", blob, file.name);

        // Add metadata
        formData.append(
            "pinataMetadata",
            JSON.stringify({
                name: file.name,
                keyvalues: {
                    originalName: file.name,
                    uploadedAt: new Date().toISOString(),
                },
            })
        );

        // Pinning options
        const options = JSON.stringify({
            cidVersion: 1,
        });
        formData.append("pinataOptions", options);

        // Upload to Pinata
        const response = await axios.post(
            "https://api.pinata.cloud/pinning/pinFileToIPFS",
            formData,
            {
                headers: {
                    pinata_api_key: pinataApiKey,
                    pinata_secret_api_key: pinataSecretKey,
                    "Content-Type": "multipart/form-data",
                },
                timeout: 300000,
                maxBodyLength: Infinity,
                maxContentLength: Infinity,
            }
        );

        const ipfsHash = response.data.IpfsHash;
        const ipfsLink = `https://gateway.pinata.cloud/ipfs/${ipfsHash}`;

        return NextResponse.json({
            success: true,
            ipfsHash,
            ipfsLink,
        });
    } catch (error) {
        console.error("IPFS Upload Failed:", error);
        return NextResponse.json({
            success: false,
            message: "Upload Failed: " + (error.response?.data?.message || error.message),
        });
    }
}