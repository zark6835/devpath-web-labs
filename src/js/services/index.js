import { endpoints } from "../api/endpoints.js";
import { ItemService } from "./ItemService.js";
import { CourseService } from "./CourseService.js";

export const categoryService = new ItemService(endpoints.categories);
export const instructorService = new ItemService(endpoints.instructors);
export const reviewService = new ItemService(endpoints.reviews);
export const moduleService = new ItemService(endpoints.modules);
export const planService = new ItemService(endpoints.plans);
export const enrollmentService = new ItemService(endpoints.enrollments);
export const promoService = new ItemService(endpoints.promocodes);
export const courseService = new CourseService(endpoints.courses, { categoryService, instructorService });
