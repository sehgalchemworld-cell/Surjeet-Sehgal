import React, { useState } from 'react';
import { Check, GraduationCap, Plus, Trash2 } from 'lucide-react';
import {
  AdmissionTaskItem,
  ChemistryContentItem,
  ClassScheduleItem,
  StudentEnquiry,
} from '../types';
import { getTodayDateStr } from '../data/demoData';
import { ConfirmModal } from './ConfirmModal';

interface RankRiseModuleProps {
  studentEnquiries: StudentEnquiry[];
  classSchedule: ClassScheduleItem[];
  chemContent: ChemistryContentItem[];
  admissionTasks: AdmissionTaskItem[];
  onAddStudentEnquiry: (item: Omit<StudentEnquiry, 'id'>) => void;
  onUpdateStudentStatus: (id: string, status: StudentEnquiry['status']) => void;
  onDeleteStudentEnquiry: (id: string) => void;
  onAddClassItem: (item: Omit<ClassScheduleItem, 'id'>) => void;
  onDeleteClassItem: (id: string) => void;
  onAddChemContent: (item: Omit<ChemistryContentItem, 'id'>) => void;
  onUpdateChemContentStatus: (id: string, status: ChemistryContentItem['status']) => void;
  onDeleteChemContent: (id: string) => void;
  onAddAdmissionTask: (item: Omit<AdmissionTaskItem, 'id' | 'completed'>) => void;
  onToggleAdmissionTask: (id: string) => void;
  onDeleteAdmissionTask: (id: string) => void;
}

type RankRiseTab = 'enquiries' | 'followups' | 'schedule' | 'content' | 'admissions';

export const RankRiseModule: React.FC<RankRiseModuleProps> = ({
  studentEnquiries,
  classSchedule,
  chemContent,
  admissionTasks,
  onAddStudentEnquiry,
  onUpdateStudentStatus,
  onDeleteStudentEnquiry,
  onAddClassItem,
  onDeleteClassItem,
  onAddChemContent,
  onUpdateChemContentStatus,
  onDeleteChemContent,
  onAddAdmissionTask,
  onToggleAdmissionTask,
  onDeleteAdmissionTask,
}) => {
  const [activeTab, setActiveTab] = useState<RankRiseTab>('enquiries');
  const [deleteTarget, setDeleteTarget] = useState<{ label: string; action: () => void } | null>(null);

  // Student Enquiry form
  const [studentName, setStudentName] = useState('');
  const [targetExam, setTargetExam] = useState<StudentEnquiry['targetExam']>('NEET');
  const [studentContact, setStudentContact] = useState('');
  const [followUpDate, setFollowUpDate] = useState(getTodayDateStr());
  const [studentNotes, setStudentNotes] = useState('');

  // Class Schedule form
  const [batchName, setBatchName] = useState('');
  const [topic, setTopic] = useState('');
  const [dayAndTime, setDayAndTime] = useState('');
  const [mode, setMode] = useState<ClassScheduleItem['mode']>('Offline Classroom');

  // Chemistry Content form
  const [chapter, setChapter] = useState('Organic Chemistry');
  const [contentTitle, setContentTitle] = useState('');
  const [contentFormat, setContentFormat] = useState<ChemistryContentItem['format']>('Lecture Video');

  // Admission Task form
  const [admTitle, setAdmTitle] = useState('');
  const [admBatch, setAdmBatch] = useState('');
  const [admDueDate, setAdmDueDate] = useState(getTodayDateStr());

  const followUpStudents = studentEnquiries.filter((s) => s.status !== 'Admitted');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-blue-500/25 bg-[#071022]/90 p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-blue-400/35 bg-blue-950/50 text-blue-300">
            <GraduationCap className="h-7 w-7" />
          </div>
          <div>
            <p className="text-xs font-medium text-blue-300">Academic Coaching Operations</p>
            <h2 className="font-display text-2xl font-semibold text-slate-100">
              Rank Rise Chemistry Gurukul
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Student enquiries · Follow-up tracker · Class schedule · Chemistry content · Admissions
            </p>
          </div>
        </div>
        <div className="flex items-center gap-5 text-xs font-mono tabular-nums text-slate-300">
          <div>
            <span className="text-slate-500 block">Enquiries</span>
            <span className="text-lg font-semibold text-blue-300">{studentEnquiries.length}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Batches</span>
            <span className="text-lg font-semibold text-slate-100">{classSchedule.length}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Admissions</span>
            <span className="text-lg font-semibold text-slate-100">
              {admissionTasks.filter((t) => !t.completed).length}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#071022] p-1 overflow-x-auto">
        {(
          [
            ['enquiries', 'Student Enquiries'],
            ['followups', `Follow-Up List (${followUpStudents.length})`],
            ['schedule', 'Class Schedule'],
            ['content', 'Chemistry Content'],
            ['admissions', 'Admission Tasks'],
          ] as [RankRiseTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === id
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Student Enquiry Tracker */}
      {activeTab === 'enquiries' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!studentName.trim()) return;
              onAddStudentEnquiry({
                studentName: studentName.trim(),
                targetExam,
                contact: studentContact.trim() || 'Not provided',
                status: 'New',
                followUpDate,
                notes: studentNotes.trim(),
              });
              setStudentName('');
              setStudentContact('');
              setStudentNotes('');
            }}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold text-slate-100">Log Student Enquiry</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Student name"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <select
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value as StudentEnquiry['targetExam'])}
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 focus:border-blue-400/70 focus:outline-none"
                aria-label="Target exam"
              >
                <option value="NEET">NEET</option>
                <option value="JEE Main">JEE Main</option>
                <option value="Class 12 Boards">Class 12 Boards</option>
                <option value="Class 11 Foundation">Class 11 Foundation</option>
              </select>
              <input
                type="text"
                value={studentContact}
                onChange={(e) => setStudentContact(e.target.value)}
                placeholder="Student/parent contact"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 font-mono focus:border-blue-400/70 focus:outline-none"
                aria-label="Follow-up date"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={studentNotes}
                onChange={(e) => setStudentNotes(e.target.value)}
                placeholder="Batch preference or enquiry notes"
                className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Add Enquiry</span>
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
            {studentEnquiries.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No student enquiries logged yet.</p>
            ) : (
              studentEnquiries.map((st) => (
                <div
                  key={st.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{st.studentName}</p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {st.targetExam} · {st.contact} · Follow-up{' '}
                      <span className="font-mono tabular-nums">{st.followUpDate}</span>
                    </p>
                    {st.notes && <p className="mt-1 text-xs text-slate-400">{st.notes}</p>}
                    {st.isDemo && (
                      <p className="mt-1 text-xs text-sky-400/80">Demonstration Data</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={st.status}
                      onChange={(e) =>
                        onUpdateStudentStatus(st.id, e.target.value as StudentEnquiry['status'])
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-blue-400/70 focus:outline-none"
                      aria-label={`Status for ${st.studentName}`}
                    >
                      <option value="New">New</option>
                      <option value="Follow-Up Due">Follow-Up Due</option>
                      <option value="Demo Attended">Demo Attended</option>
                      <option value="Admitted">Admitted</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          label: st.studentName,
                          action: () => onDeleteStudentEnquiry(st.id),
                        })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                      aria-label={`Delete ${st.studentName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Student Follow-Up List */}
      {activeTab === 'followups' && (
        <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
          {followUpStudents.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">
              All student enquiries are admitted or resolved.
            </p>
          ) : (
            followUpStudents
              .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))
              .map((st) => (
                <div
                  key={st.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{st.studentName}</p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {st.targetExam} · Status: <span className="text-amber-300">{st.status}</span> ·
                      Scheduled <span className="font-mono tabular-nums">{st.followUpDate}</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Contact: {st.contact} {st.notes ? `· ${st.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateStudentStatus(st.id, 'Demo Attended')}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50 transition-colors whitespace-nowrap"
                    >
                      Mark Demo Attended
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStudentStatus(st.id, 'Admitted')}
                      className="rounded-lg bg-emerald-600/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
                    >
                      Mark Admitted
                    </button>
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* TAB 3: Class Schedule */}
      {activeTab === 'schedule' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!batchName.trim() || !topic.trim()) return;
              onAddClassItem({
                batchName: batchName.trim(),
                topic: topic.trim(),
                dayAndTime: dayAndTime.trim() || 'Schedule TBD',
                mode,
              });
              setBatchName('');
              setTopic('');
              setDayAndTime('');
            }}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold text-slate-100">Add Class Slot</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="Batch name (e.g., NEET Achievers)"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <input
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Chemistry topic"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <input
                type="text"
                value={dayAndTime}
                onChange={(e) => setDayAndTime(e.target.value)}
                placeholder="Days & time (e.g., Mon/Wed 6 PM)"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as ClassScheduleItem['mode'])}
                  className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2 text-sm text-slate-100 focus:border-blue-400/70 focus:outline-none"
                  aria-label="Class mode"
                >
                  <option value="Offline Classroom">Offline Classroom</option>
                  <option value="Live Online">Live Online</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
            {classSchedule.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No classes scheduled yet.</p>
            ) : (
              classSchedule.map((cls) => (
                <div
                  key={cls.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{cls.batchName}</p>
                    <p className="mt-0.5 text-xs text-slate-300">{cls.topic}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      <span className="font-mono">{cls.dayAndTime}</span> · {cls.mode}
                      {cls.isDemo ? ' · Demonstration Data' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        label: cls.batchName,
                        action: () => onDeleteClassItem(cls.id),
                      })
                    }
                    className="self-end sm:self-center rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                    aria-label={`Delete ${cls.batchName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Chemistry Content Planner */}
      {activeTab === 'content' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!contentTitle.trim()) return;
              onAddChemContent({
                chapter,
                title: contentTitle.trim(),
                format: contentFormat,
                status: 'Planned',
              });
              setContentTitle('');
            }}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Plan Chemistry Content
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 focus:border-blue-400/70 focus:outline-none"
                aria-label="Chemistry branch"
              >
                <option value="Organic Chemistry">Organic Chemistry</option>
                <option value="Physical Chemistry">Physical Chemistry</option>
                <option value="Inorganic Chemistry">Inorganic Chemistry</option>
                <option value="Exam Strategy">Exam Strategy</option>
              </select>
              <input
                type="text"
                required
                value={contentTitle}
                onChange={(e) => setContentTitle(e.target.value)}
                placeholder="Lesson, trick reel, or notes title"
                className="sm:col-span-2 rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={contentFormat}
                  onChange={(e) =>
                    setContentFormat(e.target.value as ChemistryContentItem['format'])
                  }
                  className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2 text-sm text-slate-100 focus:border-blue-400/70 focus:outline-none"
                  aria-label="Content format"
                >
                  <option value="Lecture Video">Lecture Video</option>
                  <option value="Short Reel">Short Reel</option>
                  <option value="PDF Notes">PDF Notes</option>
                  <option value="Practice Test">Practice Test</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
            {chemContent.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No chemistry content planned yet.</p>
            ) : (
              chemContent.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{item.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {item.chapter} · {item.format}
                      {item.isDemo ? ' · Demonstration Data' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={item.status}
                      onChange={(e) =>
                        onUpdateChemContentStatus(
                          item.id,
                          e.target.value as ChemistryContentItem['status']
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-blue-400/70 focus:outline-none"
                      aria-label={`Status for ${item.title}`}
                    >
                      <option value="Planned">Planned</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Ready">Ready</option>
                      <option value="Published">Published</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          label: item.title,
                          action: () => onDeleteChemContent(item.id),
                        })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Admission Task Tracker */}
      {activeTab === 'admissions' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!admTitle.trim()) return;
              onAddAdmissionTask({
                title: admTitle.trim(),
                batch: admBatch.trim() || 'General Admissions',
                dueDate: admDueDate,
              });
              setAdmTitle('');
              setAdmBatch('');
            }}
            className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold text-slate-100">Add Admission Task</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={admTitle}
                onChange={(e) => setAdmTitle(e.target.value)}
                placeholder="Admission task description"
                className="sm:col-span-2 rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <input
                type="text"
                value={admBatch}
                onChange={(e) => setAdmBatch(e.target.value)}
                placeholder="Target batch"
                className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-400/70 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  value={admDueDate}
                  onChange={(e) => setAdmDueDate(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-700/80 bg-[#040915] px-2.5 py-2 text-sm text-slate-100 font-mono focus:border-blue-400/70 focus:outline-none"
                  aria-label="Admission task due date"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 divide-y divide-slate-800/80">
            {admissionTasks.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No admission tasks logged yet.</p>
            ) : (
              admissionTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleAdmissionTask(task.id)}
                      aria-label={task.completed ? 'Reopen admission task' : 'Complete admission task'}
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        task.completed
                          ? 'border-blue-400 bg-blue-500 text-slate-950'
                          : 'border-slate-600 bg-slate-950 hover:border-blue-400'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>
                    <div>
                      <p
                        className={`text-sm font-medium ${
                          task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {task.batch} · Due <span className="font-mono tabular-nums">{task.dueDate}</span>
                        {task.isDemo ? ' · Demonstration Data' : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        label: task.title,
                        action: () => onDeleteAdmissionTask(task.id),
                      })
                    }
                    className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                    aria-label={`Delete ${task.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Confirm deletion"
        description={`Remove "${deleteTarget?.label ?? ''}" from Rank Rise Chemistry Gurukul records?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          deleteTarget?.action();
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
