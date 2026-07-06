"use server";

import { db } from "@/db";
import { employees, priorityEnum, projectStageEnum, projectTasks, projectUpdates, projects, taskStatusEnum } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

const stages = projectStageEnum.enumValues;
const priorities = priorityEnum.enumValues;
const taskStatuses = taskStatusEnum.enumValues;

function textValue(formData: FormData, key: string, fallback = "") {
  const value = formData.get(key);
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function optionalText(formData: FormData, key: string) {
  const value = textValue(formData, key);
  return value.length > 0 ? value : null;
}

function integerValue(formData: FormData, key: string, fallback = 0) {
  const value = Number.parseInt(textValue(formData, key), 10);
  return Number.isFinite(value) ? value : fallback;
}

function moneyValue(formData: FormData, key: string) {
  return Math.max(0, integerValue(formData, key, 0));
}

function decimalText(formData: FormData, key: string, fallback = "0") {
  const raw = textValue(formData, key, fallback).replace(/,/g, "");
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value < 0) return fallback;
  return value.toFixed(2);
}

function progressValue(formData: FormData, key: string) {
  return Math.min(100, Math.max(0, integerValue(formData, key, 0)));
}

function employeeIdValue(formData: FormData, key: string) {
  const value = integerValue(formData, key, 0);
  return value > 0 ? value : null;
}

function stageValue(formData: FormData, key: string) {
  const value = textValue(formData, key, "lead");
  return stages.includes(value as (typeof stages)[number]) ? (value as (typeof stages)[number]) : "lead";
}

function priorityValue(formData: FormData, key: string) {
  const value = textValue(formData, key, "normal");
  return priorities.includes(value as (typeof priorities)[number]) ? (value as (typeof priorities)[number]) : "normal";
}

function taskStatusValue(formData: FormData, key: string) {
  const value = textValue(formData, key, "todo");
  return taskStatuses.includes(value as (typeof taskStatuses)[number])
    ? (value as (typeof taskStatuses)[number])
    : "todo";
}

function projectCodeValue(formData: FormData) {
  const code = textValue(formData, "projectCode");
  if (code) return code.toUpperCase().replace(/\s+/g, "-");
  return `SOL-${Date.now().toString().slice(-7)}`;
}

export async function addEmployee(formData: FormData) {
  const name = textValue(formData, "name");
  if (!name) return;

  await db.insert(employees).values({
    name,
    role: textValue(formData, "role", "Technician"),
    phone: optionalText(formData, "phone"),
    email: optionalText(formData, "email"),
    pin: textValue(formData, "pin", "1234"),
  });

  revalidatePath("/");
}

export async function createProject(formData: FormData) {
  const customerName = textValue(formData, "customerName");
  const siteAddress = textValue(formData, "siteAddress");
  if (!customerName || !siteAddress) return;

  await db.insert(projects).values({
    projectCode: projectCodeValue(formData),
    customerName,
    siteAddress,
    systemSizeKw: decimalText(formData, "systemSizeKw"),
    contractValue: moneyValue(formData, "contractValue"),
    stage: stageValue(formData, "stage"),
    priority: priorityValue(formData, "priority"),
    progress: progressValue(formData, "progress"),
    assignedEmployeeId: employeeIdValue(formData, "assignedEmployeeId"),
    startDate: optionalText(formData, "startDate"),
    targetDate: optionalText(formData, "targetDate"),
    notes: optionalText(formData, "notes"),
    updatedAt: new Date(),
  });

  revalidatePath("/");
}

export async function updateProject(formData: FormData) {
  const projectId = integerValue(formData, "projectId");
  if (projectId <= 0) return;

  await db
    .update(projects)
    .set({
      stage: stageValue(formData, "stage"),
      priority: priorityValue(formData, "priority"),
      progress: progressValue(formData, "progress"),
      assignedEmployeeId: employeeIdValue(formData, "assignedEmployeeId"),
      targetDate: optionalText(formData, "targetDate"),
      notes: optionalText(formData, "notes"),
      updatedAt: new Date(),
    })
    .where(eq(projects.id, projectId));

  revalidatePath("/");
}

export async function addProjectUpdate(formData: FormData) {
  const projectId = integerValue(formData, "projectId");
  const employeeId = integerValue(formData, "employeeId");
  const title = textValue(formData, "title");
  const note = textValue(formData, "note");
  if (projectId <= 0 || employeeId <= 0 || !title || !note) return;

  const stage = stageValue(formData, "stage");
  const progressAfter = progressValue(formData, "progressAfter");

  await db.insert(projectUpdates).values({
    projectId,
    employeeId,
    title,
    note,
    stage,
    progressAfter,
    blockers: optionalText(formData, "blockers"),
    hoursWorked: decimalText(formData, "hoursWorked"),
  });

  await db
    .update(projects)
    .set({
      stage,
      progress: progressAfter,
      updatedAt: new Date(),
    })
    .where(eq(projects.id, projectId));

  revalidatePath("/");
}

export async function addTask(formData: FormData) {
  const projectId = integerValue(formData, "projectId");
  const title = textValue(formData, "title");
  if (projectId <= 0 || !title) return;

  await db.insert(projectTasks).values({
    projectId,
    title,
    status: taskStatusValue(formData, "status"),
    ownerEmployeeId: employeeIdValue(formData, "ownerEmployeeId"),
    dueDate: optionalText(formData, "dueDate"),
  });

  revalidatePath("/");
}

export async function updateTaskStatus(formData: FormData) {
  const taskId = integerValue(formData, "taskId");
  if (taskId <= 0) return;

  const status = taskStatusValue(formData, "status");

  await db
    .update(projectTasks)
    .set({
      status,
      completedAt: status === "done" ? new Date() : null,
    })
    .where(eq(projectTasks.id, taskId));

  revalidatePath("/");
}
