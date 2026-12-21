import { useMemo, useState } from "react";

function formatDate(date) {
    const year = date.getFullYear();
    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");
    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getTodayString() {
    return formatDate(new Date());
}

function getQuickDates(startDateString) {
    const startDate = startDateString
        ? new Date(`${startDateString}T00:00:00`)
        : new Date();

    startDate.setHours(0, 0, 0, 0);

    return Array.from(
        { length: 5 },
        (_, index) => {
            const date = new Date(startDate);

            date.setDate(
                startDate.getDate() + index
            );

            return date;
        }
    );
}

function formatTime(dateTime) {
    return new Date(
        dateTime
    ).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit"
    });
}

function formatSelectedDate(dateString) {
    return new Date(
        `${dateString}T00:00:00`
    ).toLocaleDateString(
        undefined,
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}

export default function BookingCalendar({
    openingHours,
    courts,
    venueClosures,
    selectedDate,
    onDateSelect,
    availabilityByCourt,
    selectedSlots = [],
    maxSlots = 3,
    onSlotToggle,
    isLoading
}) {
    // Once the maximum is chosen, other open slots can't be added until
    // one is removed (tapping a selected slot removes it).
    const isAtSlotLimit = selectedSlots.length >= maxSlots;

    const todayString = getTodayString();

    const [quickDateStart, setQuickDateStart] =
        useState(todayString);

    const quickDates = useMemo(
        () => getQuickDates(quickDateStart),
        [quickDateStart]
    );

    const activeCourts = useMemo(
        () =>
            (courts ?? []).filter(
                (court) =>
                    court.isActive !== false
            ),
        [courts]
    );

    const openingHoursByDay = useMemo(
        () => {
            return new Map(
                (openingHours ?? []).map(
                    (hours) => [
                        Number(hours.dayOfWeek),
                        hours
                    ]
                )
            );
        },
        [openingHours]
    );

    const closureDates = useMemo(
        () =>
            new Set(
                (venueClosures ?? []).map(
                    (closure) =>
                        String(
                            closure.date
                        ).slice(0, 10)
                )
            ),
        [venueClosures]
    );

    function getDayStatus(date) {
        const dateString =
            formatDate(date);

        if (dateString < todayString) {
            return "past";
        }

        if (
            closureDates.has(
                dateString
            )
        ) {
            return "closed";
        }

        const hours =
            openingHoursByDay.get(
                date.getDay()
            );

        if (!hours) {
            return "unconfigured";
        }

        if (hours.isClosed) {
            return "closed";
        }

        return "available";
    }

    const selectedDateStatus = useMemo(
        () => {
            if (!selectedDate) {
                return null;
            }

            const date =
                new Date(
                    `${selectedDate}T00:00:00`
                );

            return getDayStatus(
                date
            );
        },
        [
            selectedDate,
            openingHoursByDay,
            closureDates,
            todayString
        ]
    );

    const timeSlots = useMemo(() => {
        if (
            selectedDateStatus !==
            "available"
        ) {
            return [];
        }

        for (
            const court of activeCourts
        ) {
            const availability =
                availabilityByCourt?.[
                    court.id
                ];

            if (
                availability &&
                availability.length > 0
            ) {
                return availability;
            }
        }

        return [];
    }, [
        activeCourts,
        availabilityByCourt,
        selectedDateStatus
    ]);

    function handleDatePickerChange(
        event
    ) {
        const date =
            event.target.value;

        if (!date) {
            return;
        }

        /*
         * The date picker is the only thing
         * that moves the five-day window.
         */
        setQuickDateStart(date);

        onDateSelect(date);
    }

    return (
        <div className="booking-calendar">
            <div className="booking-date-selector">
                <div className="booking-date-options">
                    {quickDates.map(
                        (date) => {
                            const dateString =
                                formatDate(
                                    date
                                );

                            const status =
                                getDayStatus(
                                    date
                                );

                            const isSelected =
                                selectedDate ===
                                dateString;

                            const isToday =
                                dateString ===
                                todayString;

                            return (
                                <button
                                    key={
                                        dateString
                                    }
                                    type="button"
                                    className={[
                                        "booking-date-option",
                                        status ===
                                        "closed"
                                            ? "closed"
                                            : "",
                                        status ===
                                        "unconfigured"
                                            ? "unconfigured"
                                            : "",
                                        isSelected
                                            ? "selected"
                                            : ""
                                    ]
                                        .filter(
                                            Boolean
                                        )
                                        .join(
                                            " "
                                        )}
                                    onClick={() =>
                                        onDateSelect(
                                            dateString
                                        )
                                    }
                                >
                                    <span className="booking-date-label">
                                        {status ===
                                        "closed"
                                            ? "Closed"
                                            : status ===
                                              "unconfigured"
                                                ? "Unavailable"
                                                : isToday
                                                    ? "Today"
                                                    : date.toLocaleDateString(
                                                          undefined,
                                                          {
                                                              weekday:
                                                                  "short"
                                                          }
                                                      )}
                                    </span>

                                    <span className="booking-date-number">
                                        {date.getDate()}
                                    </span>

                                    <span className="booking-date-month">
                                        {date.toLocaleDateString(
                                            undefined,
                                            {
                                                month:
                                                    "short"
                                            }
                                        )}
                                    </span>
                                </button>
                            );
                        }
                    )}
                </div>

                <div className="booking-date-picker">
                    <label htmlFor="booking-date">
                        <span>
                            Choose date
                        </span>

                        <input
                            id="booking-date"
                            type="date"
                            min={todayString}
                            value={
                                selectedDate
                            }
                            onChange={
                                handleDatePickerChange
                            }
                        />
                    </label>
                </div>
            </div>

            {selectedDate && (
                <section className="booking-availability">
                    <div className="booking-availability-header">
                        <div>
                            <h3>
                                {formatSelectedDate(
                                    selectedDate
                                )}
                            </h3>

                            <p>
                                {selectedDateStatus ===
                                "closed"
                                    ? "This venue is closed on this date."
                                    : selectedDateStatus ===
                                      "unconfigured"
                                        ? "Opening hours have not been configured for this date."
                                        : `Select up to ${maxSlots} open slots, on any courts and times. Tap a selected slot to remove it.`}
                            </p>
                        </div>

                        {selectedDateStatus ===
                            "available" && (
                            <div className="availability-legend">
                                <span>
                                    <span className="legend-indicator available" />
                                    Available
                                </span>

                                <span>
                                    <span className="legend-indicator selected" />
                                    Selected
                                </span>

                                <span>
                                    <span className="legend-indicator booked" />
                                    Booked
                                </span>
                            </div>
                        )}
                    </div>

                    {selectedDateStatus ===
                    "closed" ? (
                        <div className="booking-date-closed">
                            <strong>
                                Venue Closed
                            </strong>

                            <p>
                                No bookings are
                                available for this
                                date.
                            </p>
                        </div>
                    ) : selectedDateStatus ===
                      "unconfigured" ? (
                        <div className="booking-date-closed">
                            <strong>
                                No Opening Hours
                            </strong>

                            <p>
                                This venue has not
                                configured opening
                                hours for this day.
                            </p>
                        </div>
                    ) : isLoading ? (
                        <div className="availability-loading">
                            Loading availability...
                        </div>
                    ) : activeCourts.length ===
                      0 ? (
                        <div className="empty-message">
                            No active courts are
                            available at this venue.
                        </div>
                    ) : timeSlots.length ===
                      0 ? (
                        <div className="empty-message">
                            No availability is
                            available for this date.
                        </div>
                    ) : (
                        <div className="availability-table-wrapper">
                            <div
                                className="availability-table"
                                style={{
                                    // Column widths come from CSS variables so
                                    // they can shrink on phones (see index.css).
                                    gridTemplateColumns:
                                        `var(--time-column-width, 120px) repeat(${activeCourts.length}, minmax(var(--court-column-width, 110px), 1fr))`
                                }}
                            >
                                <div className="availability-corner">
                                    Time
                                </div>

                                {activeCourts.map(
                                    (
                                        court
                                    ) => (
                                        <div
                                            key={
                                                court.id
                                            }
                                            className="availability-court-header"
                                        >
                                            {
                                                court.name
                                            }
                                        </div>
                                    )
                                )}

                                {timeSlots.map(
                                    (
                                        timeSlot
                                    ) => (
                                        <div
                                            key={
                                                timeSlot.startTime
                                            }
                                            className="availability-time-row"
                                        >
                                            <div className="availability-time-label">
                                                {formatTime(
                                                    timeSlot.startTime
                                                )}
                                            </div>

                                            {activeCourts.map(
                                                (
                                                    court
                                                ) => {
                                                    const courtAvailability =
                                                        availabilityByCourt?.[
                                                            court.id
                                                        ] ??
                                                        [];

                                                    const slot =
                                                        courtAvailability.find(
                                                            (
                                                                item
                                                            ) =>
                                                                item.startTime ===
                                                                timeSlot.startTime
                                                        );

                                                    const isAvailable =
                                                        slot?.available ===
                                                        true;

                                                    const isSelected =
                                                        selectedSlots.some(
                                                            (selected) =>
                                                                selected.courtId ===
                                                                    court.id &&
                                                                selected.startTime ===
                                                                    timeSlot.startTime
                                                        );

                                                    const isBlockedByLimit =
                                                        isAvailable &&
                                                        !isSelected &&
                                                        isAtSlotLimit;

                                                    return (
                                                        <button
                                                            key={`${court.id}-${timeSlot.startTime}`}
                                                            type="button"
                                                            disabled={
                                                                !isAvailable ||
                                                                isBlockedByLimit
                                                            }
                                                            aria-pressed={
                                                                isAvailable
                                                                    ? isSelected
                                                                    : undefined
                                                            }
                                                            title={
                                                                isBlockedByLimit
                                                                    ? `You can book up to ${maxSlots} slots. Remove one to choose another.`
                                                                    : undefined
                                                            }
                                                            className={[
                                                                "availability-cell",
                                                                isAvailable
                                                                    ? "available"
                                                                    : "booked",
                                                                isSelected
                                                                    ? "selected"
                                                                    : "",
                                                                isBlockedByLimit
                                                                    ? "limit-reached"
                                                                    : ""
                                                            ]
                                                                .filter(
                                                                    Boolean
                                                                )
                                                                .join(
                                                                    " "
                                                                )}
                                                            onClick={() =>
                                                                onSlotToggle(
                                                                    {
                                                                        ...slot,
                                                                        courtId:
                                                                            court.id,
                                                                        courtName:
                                                                            court.name
                                                                    }
                                                                )
                                                            }
                                                        >
                                                            {isAvailable
                                                                ? isSelected
                                                                    ? "Selected"
                                                                    : "Open"
                                                                : "Booked"}
                                                        </button>
                                                    );
                                                }
                                            )}
                                        </div>
                                    )
                                )}
                            </div>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}