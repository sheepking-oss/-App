const moment = require('moment');

class DateUtils {
    constructor() {
        this.DATE_FORMAT = 'YYYY-MM-DD';
        this.TIME_FORMAT = 'HH:mm:ss';
        this.DATETIME_FORMAT = 'YYYY-MM-DD HH:mm:ss';
    }

    formatDate(date) {
        return moment(date).format(this.DATE_FORMAT);
    }

    formatTime(date) {
        return moment(date).format(this.TIME_FORMAT);
    }

    formatDateTime(date) {
        return moment(date).format(this.DATETIME_FORMAT);
    }

    parseDate(dateString) {
        return moment(dateString, this.DATE_FORMAT);
    }

    getTodayString() {
        return moment().format(this.DATE_FORMAT);
    }

    getYesterdayString() {
        return moment().subtract(1, 'day').format(this.DATE_FORMAT);
    }

    getTomorrowString() {
        return moment().add(1, 'day').format(this.DATE_FORMAT);
    }

    getDateStringFromDaysAgo(days) {
        return moment().subtract(days, 'day').format(this.DATE_FORMAT);
    }

    isToday(dateString) {
        return this.formatDate(dateString) === this.getTodayString();
    }

    isYesterday(dateString) {
        return this.formatDate(dateString) === this.getYesterdayString();
    }

    isDateValid(dateString) {
        return moment(dateString, this.DATE_FORMAT, true).isValid();
    }

    isDateInRange(dateString, startDate, endDate) {
        const date = this.parseDate(dateString);
        const start = this.parseDate(startDate);
        const end = this.parseDate(endDate);
        return date.isBetween(start, end, 'day', '[]');
    }

    daysBetween(dateString1, dateString2) {
        const date1 = this.parseDate(dateString1);
        const date2 = this.parseDate(dateString2);
        return Math.abs(date1.diff(date2, 'days'));
    }

    getDayOfWeek(dateString) {
        return this.parseDate(dateString).isoWeekday();
    }

    isSameDay(dateString1, dateString2) {
        return this.formatDate(dateString1) === this.formatDate(dateString2);
    }

    addDays(dateString, days) {
        return this.parseDate(dateString).add(days, 'day').format(this.DATE_FORMAT);
    }

    subtractDays(dateString, days) {
        return this.parseDate(dateString).subtract(days, 'day').format(this.DATE_FORMAT);
    }

    getStartOfDay(dateString) {
        return this.parseDate(dateString).startOf('day').toISOString();
    }

    getEndOfDay(dateString) {
        return this.parseDate(dateString).endOf('day').toISOString();
    }

    normalizeDateTimeForStorage(dateString, timeString) {
        const date = this.parseDate(dateString);
        const [hours, minutes, seconds] = timeString.split(':').map(Number);
        date.hours(hours).minutes(minutes).seconds(seconds || 0);
        return date.toISOString();
    }

    isDateBefore(dateString1, dateString2) {
        return this.parseDate(dateString1).isBefore(this.parseDate(dateString2));
    }

    isDateAfter(dateString1, dateString2) {
        return this.parseDate(dateString1).isAfter(this.parseDate(dateString2));
    }

    isDateSameOrBefore(dateString1, dateString2) {
        return this.parseDate(dateString1).isSameOrBefore(this.parseDate(dateString2));
    }

    isDateSameOrAfter(dateString1, dateString2) {
        return this.parseDate(dateString1).isSameOrAfter(this.parseDate(dateString2));
    }

    getDateRange(startDate, endDate) {
        const dates = [];
        const start = this.parseDate(startDate);
        const end = this.parseDate(endDate);
        const current = start.clone();

        while (current.isSameOrBefore(end)) {
            dates.push(current.format(this.DATE_FORMAT));
            current.add(1, 'day');
        }

        return dates;
    }

    getWeekDates(referenceDate) {
        const date = this.parseDate(referenceDate);
        const startOfWeek = date.clone().startOf('isoWeek');
        const endOfWeek = date.clone().endOf('isoWeek');
        return this.getDateRange(
            startOfWeek.format(this.DATE_FORMAT),
            endOfWeek.format(this.DATE_FORMAT)
        );
    }

    getMonthDates(year, month) {
        const date = moment({ year, month: month - 1 });
        const startOfMonth = date.clone().startOf('month');
        const endOfMonth = date.clone().endOf('month');
        return this.getDateRange(
            startOfMonth.format(this.DATE_FORMAT),
            endOfMonth.format(this.DATE_FORMAT)
        );
    }
}

module.exports = new DateUtils();
