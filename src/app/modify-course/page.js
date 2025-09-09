"use client";
import { useSearchParams } from "next/navigation";

export default function ModifyCourse() {
    const searchParams = useSearchParams();
    const courseId = searchParams.get("courseId");
    return (
        <div>
            <h1>Modify Course Page for {courseId}</h1>
        </div>
    );
}