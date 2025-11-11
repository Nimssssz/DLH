"use client";
import { useRef, useEffect, useState } from "react";

export default function StreamViewer({ link, setPassed }) {
  const [type, setType] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const contentRef = useRef(null);
  const [quizData, setQuizData] = useState(null);

  useEffect(() => {

    async function fetchType() {
      try {
        setLoading(true);
        setError(null);

        // Use GET instead of HEAD
        const res = await fetch(`/api/course?url=${encodeURIComponent(link)}`);

        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`);
        }

        const contentType = res.headers.get("content-type") || "";
        setType(contentType);

        if (contentType.includes("application/json")) {
          const data = await res.json();
          setQuizData(data);
        }
      } catch (err) {
        console.error("Error fetching content:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }


    if (link) {
      fetchType();
    }
    const handler = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, [link]);


  useEffect(() => {
    if (type?.startsWith("video") && contentRef.current) {
      const saved = localStorage.getItem(`video_progress_${link}`);
      if (saved) {
        contentRef.current.currentTime = parseFloat(saved);
      }
    }
  }, [type, link]);

  // Save video progress every 60 seconds
  useEffect(() => {
    if (!type?.startsWith("video")) return;

    const interval = setInterval(() => {
      if (contentRef.current) {
        localStorage.setItem(`video_progress_${link}`, contentRef.current.currentTime);
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [type, link]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      contentRef.current?.requestFullscreen().then(() => setIsFullscreen(true));
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false));
    }
  };

  const getContentTypeDisplay = (contentType) => {
    if (!contentType) return 'Unknown';
    if (contentType.startsWith('video')) return 'Video';
    if (contentType.startsWith('image')) return 'Image';
    if (contentType.startsWith('audio')) return 'Audio';
    if (contentType.includes('pdf')) return 'PDF';
    if (contentType.includes('text')) return 'Text';
    return 'Document';
  };

  if (!link) {
    return (
      <div className="flex flex-col items-center justify-center h-96 bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl border-2 border-dashed border-gray-300">
        <div className="text-center">
          <div className="text-6xl mb-4 text-gray-300">🔗</div>
          <h3 className="text-xl font-semibold text-gray-600 mb-2">No Content Selected</h3>
          <p className="text-gray-500">Please select a file from the sidebar to view its content.</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 bg-gradient-to-br from-red-50 to-red-100 rounded-xl border border-red-200">
        <div className="text-center p-8">
          <div className="text-6xl mb-4">⚠️</div>
          <h3 className="text-xl font-semibold text-red-700 mb-2">Content Load Error</h3>
          <p className="text-red-600 mb-4">Failed to load content: {error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl">
        <div className="text-center">
          <div className="relative w-16 h-16 mx-auto mb-6">
            <div className="absolute inset-0 border-4 border-blue-200 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
            <div className="absolute inset-2 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-xl">📱</span>
            </div>
          </div>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Loading Content</h3>
          <p className="text-gray-600">Preparing your file for viewing...</p>
        </div>
      </div>
    );
  }

  const contentUrl = `/api/course?url=${encodeURIComponent(link)}`;

  // Enhanced Video Player
  if (type?.startsWith("video")) {

    return (
      <div className={`relative bg-black rounded-xl overflow-hidden shadow-2xl ${isFullscreen ? 'fixed inset-0 z-50 rounded-none' : ''
        }`}>
        {/* Video Controls Header */}
        <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-black/70 to-transparent z-10 p-4">
          <div className="flex justify-between items-center text-white">
            <div className="flex items-center">
              <span className="mr-2 text-xl">🎥</span>
              <span className="font-medium">{getContentTypeDisplay(type)} Content</span>
            </div>
            <button
              onClick={toggleFullscreen}
              className="p-2 bg-black/50 rounded-lg hover:bg-black/70 transition-colors"
            >
              {isFullscreen ? '🔄' : '⛶'}
            </button>
          </div>
        </div>

        <video
          src={contentUrl}
          ref={contentRef}
          controls
          className="w-full h-auto max-h-[80vh] bg-black"
          poster="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='450'%3E%3Crect width='100%25' height='100%25' fill='%23000'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='%23fff' text-anchor='middle' dy='.3em'%3ELoading Video...%3C/text%3E%3C/svg%3E"
          onLoadStart={() => console.log('Video loading started')}
          onLoadedData={() => console.log('Video loaded')}
          onError={(e) => setError('Video playback error')}
          onLoadedMetadata={() => {
            const saved = localStorage.getItem(`video_progress_${link}`);
            if (saved) {
              contentRef.current.currentTime = parseFloat(saved);
            }
          }}
        >
          <p className="text-white p-4">
            Your browser doesn't support video playback.
          </p>
        </video>
      </div>
    );
  }

  // Quiz Handler
  if (type?.includes("application/json") && quizData) {
    return <Quiz quizData={quizData} setPassed={setPassed} link={link} />;
  }


  // Enhanced Image Viewer
  if (type?.startsWith("image")) {
    return (
      <div className={`relative ${isFullscreen ? 'fixed inset-0 bg-black/90 z-50 flex items-center justify-center' : 'bg-gray-50 rounded-xl border border-gray-200 p-4'
        }`}>
        {/* Image Controls Header */}
        <div className={`${isFullscreen ? 'absolute top-4 left-4 right-4' : 'mb-4'} flex justify-between items-center`}>
          <div className={`flex items-center ${isFullscreen ? 'text-white' : 'text-gray-700'}`}>
            <span className="mr-2 text-xl">🖼️</span>
            <span className="font-medium">{getContentTypeDisplay(type)} Content</span>
          </div>
          <button
            onClick={toggleFullscreen}
            className="p-2 bg-black/50 rounded-lg hover:bg-black/70 transition-colors"
          >
            {isFullscreen ? "✕" : "⛶"}
          </button>

        </div>

        <div className="flex justify-center">
          <img
            ref={contentRef}
            src={contentUrl}
            alt="Course Content"
            className={`max-w-full h-auto rounded-lg shadow-lg object-contain ${isFullscreen ? 'max-h-[calc(100vh-100px)]' : 'max-h-[70vh]'
              }`}
            onError={(e) => {
              e.target.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect width='100%25' height='100%25' fill='%23f0f0f0'/%3E%3Ctext x='50%25' y='50%25' font-size='16' fill='%23999' text-anchor='middle' dy='.3em'%3EImage failed to load%3C/text%3E%3C/svg%3E";
            }}
          />
        </div>
      </div>
    );
  }

  // Enhanced Audio Player
  if (type?.startsWith("audio")) {
    return (
      <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-8 border border-purple-200">
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">🎧</div>
          <h3 className="text-xl font-semibold text-purple-800 mb-2">Audio Content</h3>
          <p className="text-purple-600">Enjoy your audio lesson</p>
        </div>

        <div className="max-w-md mx-auto">
          <audio
            src={contentUrl}
            controls
            className="w-full h-12 bg-white rounded-lg shadow-lg"
            onError={(e) => setError('Audio playback error')}
          >
            <p className="text-purple-700 text-center mt-4">
              Your browser doesn't support audio playback.
            </p>
          </audio>
        </div>
      </div>
    );
  }

  // Enhanced Document/PDF/General Content Viewer
  return (
    <div className={`relative ${isFullscreen ? 'fixed inset-0 z-50 bg-white' : 'rounded-xl overflow-hidden shadow-lg border border-gray-200'
      }`}>
      {/* Document Controls Header */}
      <div className={`bg-gradient-to-r from-gray-50 to-blue-50 px-6 py-4 border-b border-gray-200 ${isFullscreen ? 'shadow-lg' : ''
        }`}>
        <div className="flex justify-between items-center">
          <div className="flex items-center text-gray-700">
            <span className="mr-2 text-xl">
              {type?.includes('pdf') ? '📄' : '📋'}
            </span>
            <div>
              <span className="font-semibold">{getContentTypeDisplay(type)} Viewer</span>
              <div className="text-sm text-gray-500">Interactive content</div>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <a
              href={contentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
              title="Open in new tab"
            >
              🔗
            </a>
            <button
              onClick={toggleFullscreen}
              className="p-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              {isFullscreen ? '🔄' : '⛶'}
            </button>
          </div>
        </div>
      </div>

      {/* Document Content */}
      <div className={isFullscreen ? 'h-[calc(100vh-80px)]' : 'h-[70vh]'}>
        <iframe
          ref={contentRef}
          src={contentUrl}
          className="w-full h-full border-0"
          title="Course Content"
          loading="lazy"
          allowFullScreen
          onError={(e) => setError('Document load error')}
        />
      </div>
    </div>
  );
}

function Quiz({ quizData, setPassed, link }) {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);

  const [startTime, setStartTime] = useState(null);
  const [endTime, setEndTime] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);


  useEffect(() => {
    if (!quizData?.questions) return;

    const saved = JSON.parse(localStorage.getItem(`quiz_progress_${link}`));

    let q = [...quizData.questions];
    if (q.length > 20) {
      q = q.sort(() => 0.5 - Math.random()).slice(0, 20);
    }

    // If saved progress exists, restore it
    if (saved) {
      setQuestions(saved.questions);
      setAnswers(saved.answers || {});
      setStartTime(saved.startTime);
      setEndTime(saved.endTime);
      setSubmitted(false);
    } else {
      const now = Date.now();
      const end = now + quizData.time * 60 * 1000; // time is in minutes
      setStartTime(now);
      setEndTime(end);
      setQuestions(q);
      setAnswers({});
    }
  }, [quizData]);

  useEffect(() => {
    if (!startTime || !endTime) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.floor((endTime - now) / 1000));
      setTimeLeft(remaining);

      // Auto-submit when time ends
      if (remaining <= 0 && !submitted) {
        checkQuiz();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [startTime, endTime, submitted]);

  useEffect(() => {
    if (!questions.length || startTime === null || endTime === null || submitted) return;
    localStorage.setItem(
      `quiz_progress_${link}`,
      JSON.stringify({
        questions,
        answers,
        startTime,
        endTime,
        submitted
      })
    );
  }, [questions, answers, startTime, endTime, submitted]);


  const handleAnswer = (id, value) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [id]: value }));
  };

  const checkQuiz = () => {
    if (submitted) return;
    let sc = 0;
    questions.forEach((q) => {
      const ans = answers[q.id];

      if (isCorrect(q, answers[q.id])) {
        sc += 1;
      }

    });
    setScore(sc);

    if (quizData.finalExam) {
      setPassed(sc / questions.length >= quizData.passing);
    }

    setSubmitted(true);
    localStorage.removeItem(`quiz_progress_${link}`);
  };

  const isCorrect = (q, ans) => {
    if (ans == undefined || ans === null || ans === "") return false;
    if (q.type === "true_false" || q.type === "short_answer") {
      if (
        String(ans).trim().toLowerCase() ===
        String(q.answer).trim().toLowerCase()
      ) {
        return true
      }
    } else if (q.type === "mcq") {
      const correct = Array.isArray(q.answer) ? q.answer.sort() : [q.answer];
      const given = Array.isArray(ans) ? ans.sort() : [ans];
      if (
        JSON.stringify(correct.map((x) => x.toLowerCase())) ===
        JSON.stringify(given.map((x) => x.toLowerCase()))
      ) {
        return true
      }
    }

    return false
  };

  return (
    <div className="p-8 bg-gradient-to-br from-white to-gray-50 rounded-2xl shadow-lg">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold text-gray-800">
          {quizData.quizTitle}
        </h2>
        <p className="text-gray-500 mt-2">
          {questions.length} questions • {submitted ? "Results Locked" : "Answer carefully"}
        </p>
      </div>

      {timeLeft !== null && !submitted && (
        <div className="text-red-600 font-semibold text-lg mt-2">
          Time Remaining: {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
        </div>
      )}

      {/* Questions */}
      <div className="space-y-6">
        {questions.map((q, idx) => {
          const correctAnswer = Array.isArray(q.answer) ? q.answer : [q.answer];
          return (
            <div
              key={q.id}
              className={`p-5 rounded-xl border transition-all ${submitted ? isCorrect(q, answers[q.id]) ? "border-green-400 bg-green-50" : "border-red-300 bg-red-50" : ""}`}
            >
              {/* Question */}
              <p className="font-semibold text-lg mb-3">
                {idx + 1}. {q.question}
                {submitted && answers[q.id] === undefined && (
                  <span className="ml-2 text-sm text-gray-500 italic">(Not Attempted)</span>
                )}
              </p>


              {/* Options */}
              {q.type === "mcq" && (
                <div className="space-y-2">
                  {q.options.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center p-2 rounded-lg cursor-pointer border ${submitted && "border-gray-300"
                        }`}
                    >
                      <input
                        type={Array.isArray(q.answer) ? "checkbox" : "radio"}
                        name={`q-${q.id}`}
                        value={opt}
                        disabled={submitted}
                        checked={
                          Array.isArray(answers[q.id])
                            ? answers[q.id]?.includes(opt)
                            : answers[q.id] === opt
                        }
                        onChange={(e) => {
                          if (Array.isArray(q.answer)) {
                            const prev = answers[q.id] || [];
                            if (e.target.checked) {
                              handleAnswer(q.id, [...prev, opt]);
                            } else {
                              handleAnswer(
                                q.id,
                                prev.filter((x) => x !== opt)
                              );
                            }
                          } else {
                            handleAnswer(q.id, opt);
                          }
                        }}
                        className="mr-2 accent-blue-600"
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              )}

              {q.type === "true_false" && (
                <div className="flex gap-6">
                  {["true", "false"].map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border ${submitted && "border-gray-300"
                        }`}
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        value={opt}
                        disabled={submitted}
                        onChange={() => handleAnswer(q.id, opt === "true")}
                        className="accent-blue-600"
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              )}


              {q.type === "short_answer" && (
                <input
                  type="text"
                  className={`border rounded-lg p-2 w-full focus:ring-2 focus:ring-blue-400 focus:outline-none disabled:bg-gray-100 ${submitted && "border-gray-300"
                    }`}
                  disabled={submitted}
                  value={answers[q.id] || ""}
                  placeholder="Type your answer..."
                  onChange={(e) => handleAnswer(q.id, e.target.value)}
                />
              )}

            </div>
          );
        })}
      </div>

      {/* Action */}
      {!submitted ? (
        <div className="mt-8 flex justify-center">
          <button
            onClick={checkQuiz}
            className="px-8 py-3 bg-blue-600 text-white text-lg font-medium rounded-xl hover:bg-blue-700 shadow-lg transition"
          >
            ✅ Complete Quiz
          </button>
        </div>
      ) : (
        <div className="mt-8 text-center">
          <div className="text-xl font-semibold">
            🎯 You scored{" "}
            <span className="text-blue-600">{score}</span> /{" "}
            {questions.length}
          </div>
          <div className="mt-4 w-full bg-gray-200 rounded-full h-4 overflow-hidden">
            <div
              className="bg-blue-600 h-4 transition-all"
              style={{ width: `${(score / questions.length) * 100}%` }}
            ></div>
          </div>
        </div>
      )}
    </div>
  );
}
