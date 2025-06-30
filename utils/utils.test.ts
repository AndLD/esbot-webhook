import { Utils } from './utils';
import moment from 'moment-timezone';

describe('Utils.calculateDateRange', () => {

    beforeAll(() => {
        moment.tz.setDefault('UTC');
    });

    afterAll(() => {
        moment.tz.setDefault();
    });

    // Test case for "Today"
    test('should return the correct start and end of day for \'Today\'', () => {
        const { startDate, endDate } = Utils.calculateDateRange('Today');
        const now = moment();
        expect(startDate).toBe(now.clone().startOf('day').toISOString());
        expect(endDate).toBe(now.clone().endOf('day').toISOString());
    });

    // Test case for "Nearest Week"
    test('should return the correct start of today and end of 7 days later for \'Nearest Week\'', () => {
        const { startDate, endDate } = Utils.calculateDateRange('Nearest Week');
        const now = moment();
        expect(startDate).toBe(now.clone().startOf('day').toISOString());
        expect(endDate).toBe(now.clone().add(7, 'days').endOf('day').toISOString());
    });

    // Test cases for "Nearest Weekends"
    describe('Nearest Weekends', () => {
        test('should return the upcoming weekend when today is a weekday', () => {
            // Mocking a weekday (e.g., Wednesday)
            const weekday = moment().day(3);
            jest.spyOn(moment, 'now').mockImplementation(() => weekday.valueOf());

            const { startDate, endDate } = Utils.calculateDateRange('Nearest Weekends');
            const upcomingSaturday = weekday.clone().day(6);
            expect(startDate).toBe(upcomingSaturday.clone().startOf('day').toISOString());
            expect(endDate).toBe(upcomingSaturday.clone().add(1, 'day').endOf('day').toISOString());

            jest.spyOn(moment, 'now').mockRestore();
        });

        test('should return the current weekend when today is Saturday', () => {
            const saturday = moment().day(6);
            jest.spyOn(moment, 'now').mockImplementation(() => saturday.valueOf());

            const { startDate, endDate } = Utils.calculateDateRange('Nearest Weekends');
            expect(startDate).toBe(saturday.clone().startOf('day').toISOString());
            expect(endDate).toBe(saturday.clone().add(1, 'day').endOf('day').toISOString());

            jest.spyOn(moment, 'now').mockRestore();
        });

        test('should return the past weekend when today is Sunday', () => {
            const sunday = moment().day(0);
            jest.spyOn(moment, 'now').mockImplementation(() => sunday.valueOf());

            const { startDate, endDate } = Utils.calculateDateRange('Nearest Weekends');
            expect(startDate).toBe(sunday.clone().subtract(1, 'day').startOf('day').toISOString());
            expect(endDate).toBe(sunday.clone().endOf('day').toISOString());

            jest.spyOn(moment, 'now').mockRestore();
        });
    });

    // Test case for a specific date string
    test('should return the correct start and end of day for a specific date string', () => {
        const dateString = '25/12/2024';
        const { startDate, endDate } = Utils.calculateDateRange(dateString);
        const expectedDate = moment(dateString, 'DD/MM/YYYY');
        expect(startDate).toBe(expectedDate.clone().startOf('day').toISOString());
        expect(endDate).toBe(expectedDate.clone().endOf('day').toISOString());
    });

    // Test case for a specific date string with a timezone
    test('should return the correct start and end of day for a specific date string with a timezone', () => {
        const dateString = '04/07/2025';
        const timezone = 'America/New_York';
        const { startDate, endDate } = Utils.calculateDateRange(dateString, timezone);
        const expectedDate = moment.tz(dateString, 'DD/MM/YYYY', timezone);
        expect(startDate).toBe(expectedDate.clone().startOf('day').toISOString());
        expect(endDate).toBe(expectedDate.clone().endOf('day').toISOString());
    });
});
