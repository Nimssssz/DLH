"use client";

import { useSearchParams } from "next/navigation";
import CourseViewer from "@/components/CourseViewer";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getCourseLinkById } from "@/utils/course_marketplace";

export default function CoursePage() {
  const searchParams = useSearchParams();
  const courseId = searchParams.get("courseId");
  const [link, setLink] = useState(null);
  useEffect(() => {
    const setCourseLink = async (courseId) => {
      try {
        const response = await getCourseLinkById(courseId);
        setLink(response);
      } catch (error) {
        console.error("Failed to fetch course link:", error);
        setLink(null);
      }
    }
    setCourseLink(courseId);
  }, [courseId]);

  if (!link) {
    return (
      <div className="flex min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 items-center justify-center">
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-red-200">
          <p className="text-red-600 flex items-center">
            <span className="mr-2">⚠️</span> No course link provided
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-block text-blue-600 hover:text-blue-800 underline"
          >
            Return to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden border border-gray-200 transition-all duration-300 hover:shadow-xl">
        {/* Course content */}
        <div className="p-6">
          <CourseViewer link={link} courseId={courseId} />
        </div>

        {/* Navigation footer */}
        <div className="bg-gray-50 p-4 border-t border-gray-200">
          <div className="flex justify-between">
            <Link
              href="/dashboard"
              className="flex items-center text-blue-600 hover:text-blue-800 transition-colors duration-200"
            >
              <span className="mr-2">←</span>
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
