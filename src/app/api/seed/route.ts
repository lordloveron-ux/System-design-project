import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, hasRole, hashPassword } from "@/lib/auth";

export async function POST() {
  try {
    if (process.env.NODE_ENV === "production" || process.env.ALLOW_DEMO_SEED !== "true") {
      return NextResponse.json(
        { error: "Demo data seeding is disabled." },
        { status: 403 }
      );
    }

    const user = await getSessionUser();
    if (!hasRole(user, ["ADMIN"])) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const existingCount = await prisma.user.count();
    if (existingCount > 0) {
      return NextResponse.json({
        ok: true,
        seeded: false,
        message: "Database already contains users.",
      });
    }

    const demoHash = await hashPassword("Leap@2026");

    const fcit = await prisma.faculty.create({
      data: { code: "FICT", name: "Faculty of Information & Communication Technology" },
    });
    const fdi = await prisma.faculty.create({
      data: { code: "FDI", name: "Faculty of Design Innovation" },
    });

    const bscSE = await prisma.programme.create({
      data: {
        faculty_id: fcit.faculty_id,
        name: "BSc (Hons) Software Engineering with Multimedia",
        level: "BACHELOR",
      },
    });
    const baDesign = await prisma.programme.create({
      data: {
        faculty_id: fdi.faculty_id,
        name: "BA (Hons) Creative Multimedia",
        level: "BACHELOR",
      },
    });

    const adminUser = await prisma.user.create({
      data: { email: "admin@limkokwing.edu.sl", password_hash: demoHash, role: "ADMIN", status: "ACTIVE" },
    });
    await prisma.user.create({
      data: { email: "dean@limkokwing.edu.sl", password_hash: demoHash, role: "MANAGEMENT", status: "ACTIVE" },
    });
    const coordUser = await prisma.user.create({
      data: { email: "coordinator@limkokwing.edu.sl", password_hash: demoHash, role: "COORDINATOR", status: "ACTIVE" },
    });
    const acadUser = await prisma.user.create({
      data: { email: "supervisor@limkokwing.edu.sl", password_hash: demoHash, role: "ACADEMIC_SUPERVISOR", status: "ACTIVE" },
    });
    const hostSupUser = await prisma.user.create({
      data: { email: "hr@technova.sl", password_hash: demoHash, role: "HOST_SUPERVISOR", status: "ACTIVE" },
    });
    const studentUser1 = await prisma.user.create({
      data: { email: "aisha.ali@student.limkokwing.edu.sl", password_hash: demoHash, role: "STUDENT", status: "ACTIVE" },
    });
    const studentUser2 = await prisma.user.create({
      data: { email: "kevin.raj@student.limkokwing.edu.sl", password_hash: demoHash, role: "STUDENT", status: "PENDING" },
    });

    const coordinator = await prisma.coordinator.create({
      data: {
        user_id: coordUser.user_id,
        full_name: "Dr. Farah Nadia",
        phone: "+232-76-000100",
        office: "Block A, Level 2, LEAP Office",
      },
    });

    const acadSup = await prisma.academicSupervisor.create({
      data: {
        user_id: acadUser.user_id,
        faculty_id: fcit.faculty_id,
        full_name: "Mr. Arif Rahman",
        phone: "+232-76-000200",
        max_students: 10,
      },
    });

    const hostOrg1 = await prisma.hostOrganization.create({
      data: {
        name: "TechNova Solutions Ltd",
        sector: "Software & Cloud",
        address: "Hill Station, Freetown",
        contact_email: "hr@technova.sl",
        contact_phone: "+232-76-111222",
        mou_status: "SIGNED",
      },
    });

    const hostOrg2 = await prisma.hostOrganization.create({
      data: {
        name: "PixelCraft Creative Studio",
        sector: "Digital Media & UX",
        address: "Wilkinson Road, Freetown",
        contact_email: "talent@pixelcraft.sl",
        contact_phone: "+232-76-333444",
        mou_status: "PENDING",
      },
    });

    const hostSup1 = await prisma.hostSupervisor.create({
      data: {
        host_id: hostOrg1.host_id,
        user_id: hostSupUser.user_id,
        full_name: "Sarah Chen",
        position: "Engineering Manager",
        phone: "+232-76-555666",
      },
    });

    const student1 = await prisma.student.create({
      data: {
        user_id: studentUser1.user_id,
        programme_id: bscSE.programme_id,
        student_number: "LKW-2026-0118",
        full_name: "Aisha binti Ali",
        phone: "+232-76-777888",
        year_of_study: 3,
        internship_status: "PLACED",
      },
    });

    await prisma.student.create({
      data: {
        user_id: studentUser2.user_id,
        programme_id: baDesign.programme_id,
        student_number: "LKW-2026-0245",
        full_name: "Kevin Raj",
        phone: "+232-76-999000",
        year_of_study: 3,
        internship_status: "NOT_APPLIED",
      },
    });

    const opp1 = await prisma.internshipOpportunity.create({
      data: {
        host_id: hostOrg1.host_id,
        title: "Full-Stack Software Engineering Intern",
        description: "Build web portals with Next.js, Prisma ORM, and Neon PostgreSQL alongside senior engineers.",
        slots: 3,
        start_date: new Date("2026-09-01"),
        end_date: new Date("2026-12-18"),
        status: "OPEN",
      },
    });

    await prisma.internshipOpportunity.create({
      data: {
        host_id: hostOrg2.host_id,
        title: "UI/UX & Motion Design Intern",
        description: "Support product design, Figma prototyping, and usability testing.",
        slots: 2,
        start_date: new Date("2026-09-15"),
        end_date: new Date("2026-12-30"),
        status: "OPEN",
      },
    });

    const app1 = await prisma.application.create({
      data: {
        student_id: student1.student_id,
        opportunity_id: opp1.opportunity_id,
        coordinator_id: coordinator.coordinator_id,
        cover_letter: "Passionate about full-stack TypeScript and relational database design.",
        status: "APPROVED",
      },
    });

    const placement1 = await prisma.placement.create({
      data: {
        application_id: app1.application_id,
        supervisor_id: acadSup.supervisor_id,
        host_supervisor_id: hostSup1.host_supervisor_id,
        start_date: new Date("2026-09-01"),
        end_date: new Date("2026-12-18"),
        status: "ACTIVE",
      },
    });

    await prisma.supervision.create({
      data: {
        placement_id: placement1.placement_id,
        supervisor_id: acadSup.supervisor_id,
        week_no: 1,
        comments: "Completed onboarding and Neon PostgreSQL setup. Strong start.",
      },
    });

    await prisma.visit.create({
      data: {
        placement_id: placement1.placement_id,
        supervisor_id: acadSup.supervisor_id,
        visit_date: new Date("2026-10-15T10:00:00Z"),
        visit_type: "ONSITE",
        findings: "Workstation and mentorship verified. Host supervisor is satisfied with deliverables.",
        status: "COMPLETED",
      },
    });

    await prisma.assessment.create({
      data: {
        placement_id: placement1.placement_id,
        assessor_user_id: hostSupUser.user_id,
        assessor_role: "HOST_SUPERVISOR",
        score: 91.5,
        comments: "Consistently delivers clean PRs and collaborates well with the engineering team.",
      },
    });

    await prisma.report.create({
      data: {
        placement_id: placement1.placement_id,
        report_type: "MIDTERM",
        file_url: "/uploads/reports/aisha-midterm-2026.pdf",
        status: "SUBMITTED",
      },
    });

    await prisma.notification.create({
      data: {
        user_id: studentUser1.user_id,
        message: "Your placement at TechNova Solutions Ltd is ACTIVE.",
      },
    });

    await prisma.auditLog.create({
      data: {
        user_id: adminUser.user_id,
        action: "DEMO_DATA_SEEDED",
        entity_name: "System",
      },
    });

    return NextResponse.json({
      ok: true,
      seeded: true,
      message: "Demo data seeded to Neon PostgreSQL for all 6 roles.",
    });
  } catch (err) {
    console.error("Seed error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Seeding failed" },
      { status: 500 }
    );
  }
}

