import { describe, expect, it } from 'vitest';
import { createCourse, createSchool, createStudent, createTeacher, enrol, prisma } from './helpers.js';

describe('database rules', () => {
  it('refuses a student account without a school', async () => {
    await expect(
      prisma.user.create({ data: { fullName: 'No School', email: 'no-school@test.tz', passwordHash: 'x', role: 'STUDENT' } }),
    ).rejects.toThrow(/User_school_required/);
  });

  it('refuses enrolment in a course of another school', async () => {
    const [here, there] = await Promise.all([createSchool(), createSchool()]);
    const student = await createStudent(here.id);
    const course = await createCourse(there.id, (await createTeacher(there.id)).id);
    await expect(enrol(student.id, course.id)).rejects.toThrow(/different schools/);
  });

  it('refuses a course taught by a teacher of another school', async () => {
    const [here, there] = await Promise.all([createSchool(), createSchool()]);
    const teacher = await createTeacher(there.id);
    await expect(createCourse(here.id, teacher.id)).rejects.toThrow(/different schools/);
  });

  it('refuses a second enrolment in the same course', async () => {
    const school = await createSchool();
    const student = await createStudent(school.id);
    const course = await createCourse(school.id, (await createTeacher(school.id)).id);
    await enrol(student.id, course.id);
    await expect(enrol(student.id, course.id)).rejects.toThrow(/Unique constraint/);
  });

  it('refuses a verified payment whose amount differs from the expected amount', async () => {
    const school = await createSchool();
    const plan = await prisma.subscriptionPlan.create({
      data: { code: `C-${school.code}`, nameEn: 'P', nameSw: 'P', descriptionEn: '', descriptionSw: '', priceTzs: 1000, durationDays: 30 },
    });
    const subscription = await prisma.subscription.create({ data: { schoolId: school.id, planId: plan.id } });
    await expect(
      prisma.payment.create({
        data: { subscriptionId: subscription.id, reference: `R-${school.code}`, provider: 'MPESA', phone: '+255700000000', amount: 1000, amountReceived: 900, planName: 'P', status: 'VERIFIED', simulated: true },
      }),
    ).rejects.toThrow(/Payment_verified_amount/);
  });
});
