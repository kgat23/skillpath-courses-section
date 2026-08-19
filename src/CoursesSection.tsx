import { useEffect, useState } from "react"
import { addPropertyControls, ControlType } from "framer"

const BASE_URL = "https://syncsphere-hiv6.onrender.com"
const COURSES_URL = `${BASE_URL}/assignment/course-data`
const COUNTRY_URL = `${BASE_URL}/assignment/country-code`

// The API fails ~1/3 of the time on purpose, so one retry isn't enough
// to tell a real outage apart from bad luck.
const MAX_ATTEMPTS = 3
const RETRY_DELAY_MS = 500

interface Course {
    courseName: string
    courseCode: string
    description: string
    mainCategory: string
    shortCourse: string
    courseType: string
    pricePaise: number
    priceUsdCents: number
    mangoId: string
    refundable: boolean
}

type CountryCode = "IN" | "US"

function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchWithRetry<T>(url: string, signal: AbortSignal): Promise<T> {
    let lastError: unknown

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            const res = await fetch(url, { method: "GET", signal })
            if (!res.ok) {
                throw new Error(`Request failed with status ${res.status}`)
            }
            return (await res.json()) as T
        } catch (err) {
            lastError = err
            if (signal.aborted) throw err
            if (attempt < MAX_ATTEMPTS) await sleep(RETRY_DELAY_MS * attempt)
        }
    }

    throw lastError
}

function formatPrice(course: Course, country: CountryCode | null): string {
    // country === null means the country-code call failed; default to USD.
    if (country === "IN") {
        const rupees = course.pricePaise / 100 // paise -> rupees
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(rupees)
    }

    const dollars = course.priceUsdCents / 100 // cents -> dollars
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
    }).format(dollars)
}

type LoadState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "success"; courses: Course[]; country: CountryCode | null; countryFailed: boolean }

function useCoursesData(reloadKey: number) {
    const [state, setState] = useState<LoadState>({ status: "loading" })

    useEffect(() => {
        const controller = new AbortController()
        setState({ status: "loading" })

        async function load() {
            try {
                // Fetched independently: a failed country lookup shouldn't
                // block courses from rendering, or vice versa.
                const results = await Promise.allSettled([
                    fetchWithRetry<Course[]>(COURSES_URL, controller.signal),
                    fetchWithRetry<{ country_code: CountryCode }>(
                        COUNTRY_URL,
                        controller.signal
                    ),
                ])

                if (controller.signal.aborted) return

                const [coursesResult, countryResult] = results

                if (coursesResult.status === "rejected") {
                    setState({
                        status: "error",
                        message: "Couldn't load courses. The API may be down — try again in a moment.",
                    })
                    return
                }

                // Losing the country lookup only affects currency, not
                // content, so we fall back to USD instead of erroring out.
                const countryFailed = countryResult.status === "rejected"
                const country = countryFailed ? null : countryResult.value.country_code

                setState({
                    status: "success",
                    courses: coursesResult.value,
                    country,
                    countryFailed,
                })
            } catch (err) {
                if (controller.signal.aborted) return
                setState({
                    status: "error",
                    message: err instanceof Error ? err.message : "Something went wrong.",
                })
            }
        }

        load()
        return () => controller.abort()
    }, [reloadKey])

    return state
}

function GlobalGridStyles() {
    return (
        <style>{`
            .sp-grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 24px;
                width: 100%;
            }
            @media (max-width: 1024px) {
                .sp-grid { grid-template-columns: repeat(2, 1fr); }
            }
            @media (max-width: 640px) {
                .sp-grid { grid-template-columns: 1fr; }
            }
            .sp-desc {
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }
            @keyframes sp-spin {
                to { transform: rotate(360deg); }
            }
            @keyframes sp-pulse {
                0%, 100% { opacity: 0.6; }
                50% { opacity: 1; }
            }
        `}</style>
    )
}

interface CoursesSectionProps {
    accentColor: string
    maxCourses: number
}

export default function CoursesSection(props: CoursesSectionProps) {
    const { accentColor, maxCourses } = props
    const [reloadKey, setReloadKey] = useState(0)
    const state = useCoursesData(reloadKey)
    const retry = () => setReloadKey((k) => k + 1)

    return (
        <section
            style={{
                width: "100%",
                padding: "64px 24px",
                fontFamily: "'Inter', sans-serif",
                boxSizing: "border-box",
            }}
        >
            <GlobalGridStyles />
            <h2 style={{ fontSize: 32, marginBottom: 8 }}>Courses</h2>
            <p style={{ color: "#666", marginBottom: 32 }}>
                Pick a course and start today.
            </p>

            {state.status === "loading" && <LoadingGrid count={6} />}

            {state.status === "error" && (
                <ErrorState message={state.message} onRetry={retry} />
            )}

            {state.status === "success" && (
                <>
                    {state.countryFailed && (
                        <p
                            style={{
                                fontSize: 13,
                                color: "#888",
                                marginBottom: 16,
                            }}
                        >
                            Couldn't detect your region — showing prices in USD.
                        </p>
                    )}

                    {state.courses.length === 0 ? (
                        <EmptyState />
                    ) : (
                        <div className="sp-grid">
                            {state.courses.slice(0, maxCourses).map((course) => (
                                <CourseCard
                                    key={course.mangoId}
                                    course={course}
                                    country={state.country}
                                    accentColor={accentColor}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}
        </section>
    )
}

function CourseCard({
    course,
    country,
    accentColor,
}: {
    course: Course
    country: CountryCode | null
    accentColor: string
}) {
    return (
        <div
            style={{
                border: "1px solid #eaeaea",
                borderRadius: 12,
                padding: 20,
                display: "flex",
                flexDirection: "column",
                gap: 8,
                background: "#fff",
            }}
        >
            <span
                style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: accentColor,
                    textTransform: "uppercase",
                    letterSpacing: 0.5,
                }}
            >
                {course.mainCategory}
            </span>

            <h3 style={{ fontSize: 18, margin: 0 }}>{course.courseName}</h3>

            <p className="sp-desc" style={{ fontSize: 14, color: "#666", margin: 0 }}>
                {course.description}
            </p>

            <div
                style={{
                    marginTop: "auto",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingTop: 12,
                }}
            >
                <span style={{ fontSize: 18, fontWeight: 700 }}>
                    {formatPrice(course, country)}
                </span>
                {course.refundable && (
                    <span
                        style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: `${accentColor}1A`,
                            color: accentColor,
                        }}
                    >
                        Refundable
                    </span>
                )}
            </div>
        </div>
    )
}

function LoadingGrid({ count }: { count: number }) {
    return (
        <div className="sp-grid">
            {Array.from({ length: count }).map((_, i) => (
                <div
                    key={i}
                    style={{
                        border: "1px solid #eaeaea",
                        borderRadius: 12,
                        padding: 20,
                        height: 180,
                        background: "#f4f4f4",
                        animation: "sp-pulse 1.4s ease-in-out infinite",
                    }}
                />
            ))}
        </div>
    )
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div
            style={{
                border: "1px dashed #d33",
                borderRadius: 12,
                padding: 32,
                textAlign: "center",
                color: "#a00",
            }}
        >
            <p style={{ marginBottom: 16 }}>{message}</p>
            <button
                onClick={onRetry}
                style={{
                    border: "1px solid #a00",
                    background: "transparent",
                    color: "#a00",
                    borderRadius: 8,
                    padding: "8px 16px",
                    cursor: "pointer",
                }}
            >
                Try again
            </button>
        </div>
    )
}

function EmptyState() {
    return (
        <div
            style={{
                border: "1px dashed #ccc",
                borderRadius: 12,
                padding: 32,
                textAlign: "center",
                color: "#888",
            }}
        >
            No courses available right now. Check back soon.
        </div>
    )
}

addPropertyControls(CoursesSection, {
    accentColor: {
        type: ControlType.Color,
        title: "Accent Color",
        defaultValue: "#4A3AFF",
    },
    maxCourses: {
        type: ControlType.Number,
        title: "Max Courses",
        defaultValue: 9,
        min: 1,
        max: 10,
        step: 1,
        displayStepper: true,
    },
})
