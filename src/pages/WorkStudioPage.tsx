import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Clipboard,
  FileText,
  Mail,
  MessageSquareText,
  Plus,
  Presentation,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { WorkDraft, WorkDraftType } from "@shared/types";
import { apiRequest, jsonBody } from "@/api/client";
import { Button, Card, EmptyState, PageHeader, Pill, Skeleton } from "@/components/ui";
import { localDateString } from "@/utils/date";

const typeMeta: Record<WorkDraftType, { label: string; description: string; icon: typeof Mail }> = {
  email: {
    label: "Email architect",
    description: "Build clear, action-oriented professional messages.",
    icon: Mail,
  },
  standup: {
    label: "Stand-up coach",
    description: "Prepare concise progress, priority and blocker language.",
    icon: MessageSquareText,
  },
  meeting: {
    label: "Meeting command",
    description: "Frame purpose, decisions, questions and closure.",
    icon: BriefcaseBusiness,
  },
  presentation: {
    label: "Presentation builder",
    description: "Create a logical narrative with one memorable takeaway.",
    icon: Presentation,
  },
};

const phraseBank = [
  {
    category: "Open with purpose",
    phrases: [
      "I’m writing to align on…",
      "The purpose of this message is to…",
      "I’d like to clarify one decision before we proceed.",
    ],
  },
  {
    category: "Make a request",
    phrases: [
      "Could you please confirm whether…",
      "To keep this moving, I need…",
      "Would you be able to share this by…",
    ],
  },
  {
    category: "Disagree professionally",
    phrases: [
      "I see the logic, although I’m concerned about…",
      "I’d challenge one assumption in that approach.",
      "Could we test a smaller version before committing?",
    ],
  },
  {
    category: "Close with ownership",
    phrases: [
      "I’ll consolidate the feedback and send the next version.",
      "Unless there are objections, I’ll proceed with…",
      "The next decision we need is…",
    ],
  },
];

function generateDraft(
  type: WorkDraftType,
  fields: Record<string, string>,
): { title: string; content: string } {
  if (type === "email") {
    const greeting = fields.recipient ? `Hi ${fields.recipient},` : "Hi there,";
    return {
      title: fields.subject || "Professional follow-up",
      content: `${greeting}\n\n${fields.context || "I’m writing to provide context and align on the next step."}\n\n${fields.request || "Could you please review the proposal and confirm whether we can proceed?"}${fields.deadline ? ` It would be helpful to have your response by ${fields.deadline}.` : ""}\n\n${fields.close || "Thank you. I’ll keep the next action moving on my side."}\n\nBest,`,
    };
  }
  if (type === "standup") {
    return {
      title: "Daily stand-up update",
      content: `Yesterday\n${fields.yesterday || "I completed the highest-priority task and shared the result with the team."}\n\nToday\n${fields.today || "Today I’m focusing on the next deliverable and validating the open assumptions."}\n\nBlockers / support needed\n${fields.blocker || "No critical blocker at the moment. I’ll raise one immediately if that changes."}`,
    };
  }
  if (type === "meeting") {
    return {
      title: fields.meetingTitle || "Meeting preparation brief",
      content: `Objective\n${fields.objective || "Reach a clear decision and assign the next actions."}\n\nOpening\nThanks, everyone. The goal today is to ${fields.objective?.toLowerCase() || "reach a clear decision and assign the next actions"}.\n\nKey questions\n1. ${fields.questionOne || "What decision is required today?"}\n2. ${fields.questionTwo || "What trade-offs or risks should be explicit?"}\n3. ${fields.questionThree || "Who owns the next step and by when?"}\n\nDecision language\nLet me summarize what I’m hearing. We agree to [decision], with [owner] responsible for [action] by [date].\n\nClose\nBefore we finish, is there any material concern that has not been addressed?`,
    };
  }
  return {
    title: fields.presentationTitle || "Presentation narrative",
    content: `Opening\n${fields.hook || "The central question is not whether we can move faster, but whether we are moving in the right direction."}\n\nContext\n${fields.context || "The current situation creates a clear opportunity, but the cost of inaction is increasing."}\n\nKey insight\n${fields.insight || "The evidence points to one practical conclusion: focus creates more value than parallel activity."}\n\nEvidence\n${fields.evidence || "Use one data point, one concrete example and one customer or operational signal."}\n\nRecommendation\n${fields.recommendation || "I recommend a focused first step with explicit success criteria and a review date."}\n\nFinal takeaway\n${fields.takeaway || "Make the decision easy to repeat: one sentence the audience can remember tomorrow."}`,
  };
}

export function WorkStudioPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get("mission") ?? undefined;
  const [type, setType] = useState<WorkDraftType>("email");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [draftId, setDraftId] = useState<string | null>(null);
  const generated = useMemo(() => generateDraft(type, fields), [fields, type]);
  const [title, setTitle] = useState(generated.title);
  const [content, setContent] = useState(generated.content);
  const [copied, setCopied] = useState(false);

  const drafts = useQuery({
    queryKey: ["work-drafts"],
    queryFn: () => apiRequest<{ drafts: WorkDraft[] }>("/work/drafts"),
  });

  const save = useMutation({
    mutationFn: () =>
      draftId
        ? apiRequest<{ draft: WorkDraft }>(`/work/drafts/${draftId}`, {
            method: "PUT",
            body: jsonBody({ draftType: type, title, content }),
          })
        : apiRequest<{ draft: WorkDraft }>("/work/drafts", {
            method: "POST",
            body: jsonBody({
              draftType: type,
              title,
              content,
              localDate: localDateString(),
              missionId,
            }),
          }),
    onSuccess: ({ draft }) => {
      setDraftId(draft.id);
      void queryClient.invalidateQueries({ queryKey: ["work-drafts"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/work/drafts/${id}`, { method: "DELETE" }),
    onSuccess: (_, id) => {
      if (draftId === id) newDraft(type);
      void queryClient.invalidateQueries({ queryKey: ["work-drafts"] });
    },
  });

  const updateField = (key: string, value: string) => {
    const next = { ...fields, [key]: value };
    setFields(next);
    const nextDraft = generateDraft(type, next);
    setTitle(nextDraft.title);
    setContent(nextDraft.content);
    setDraftId(null);
  };

  const changeType = (nextType: WorkDraftType) => {
    setType(nextType);
    setFields({});
    const next = generateDraft(nextType, {});
    setTitle(next.title);
    setContent(next.content);
    setDraftId(null);
  };

  const newDraft = (nextType = type) => {
    changeType(nextType);
  };

  const loadDraft = (draft: WorkDraft) => {
    setType(draft.draftType);
    setDraftId(draft.id);
    setTitle(draft.title);
    setContent(draft.content);
    setFields({});
  };

  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1_500);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="English inside your real work"
        title="Work Studio"
        description="Turn recurring professional situations into reusable English systems. Generate a strong structure, edit it to sound like you and save the result."
        actions={
          <Pill tone="accent">
            <BriefcaseBusiness size={13} /> Practical output
          </Pill>
        }
      />

      <div className="work-tabs">
        {(Object.keys(typeMeta) as WorkDraftType[]).map((item) => {
          const Icon = typeMeta[item].icon;
          return (
            <button
              key={item}
              className={type === item ? "active" : ""}
              onClick={() => changeType(item)}
            >
              <Icon size={17} />
              <span>
                <strong>{typeMeta[item].label}</strong>
                <small>{typeMeta[item].description}</small>
              </span>
            </button>
          );
        })}
      </div>

      <div className="work-layout">
        <section className="work-builder">
          <Card>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Structured input</p>
                <h2>Define the situation</h2>
              </div>
              <button className="text-link" onClick={() => newDraft()}>
                <Plus size={14} /> New draft
              </button>
            </div>
            {type === "email" ? (
              <div className="form-grid">
                <label className="field">
                  <span>Recipient</span>
                  <input
                    value={fields.recipient ?? ""}
                    onChange={(event) => updateField("recipient", event.target.value)}
                    placeholder="Jordan"
                  />
                </label>
                <label className="field">
                  <span>Subject</span>
                  <input
                    value={fields.subject ?? ""}
                    onChange={(event) => updateField("subject", event.target.value)}
                    placeholder="Decision needed: onboarding scope"
                  />
                </label>
                <label className="field field-full">
                  <span>Context</span>
                  <textarea
                    value={fields.context ?? ""}
                    onChange={(event) => updateField("context", event.target.value)}
                    placeholder="What does the reader need to understand first?"
                  />
                </label>
                <label className="field field-full">
                  <span>Request / next step</span>
                  <textarea
                    value={fields.request ?? ""}
                    onChange={(event) => updateField("request", event.target.value)}
                    placeholder="What exactly should happen next?"
                  />
                </label>
                <label className="field">
                  <span>Deadline</span>
                  <input
                    value={fields.deadline ?? ""}
                    onChange={(event) => updateField("deadline", event.target.value)}
                    placeholder="Thursday at 3 PM"
                  />
                </label>
                <label className="field">
                  <span>Close</span>
                  <input
                    value={fields.close ?? ""}
                    onChange={(event) => updateField("close", event.target.value)}
                    placeholder="Ownership and closing tone"
                  />
                </label>
              </div>
            ) : null}
            {type === "standup" ? (
              <div className="form-stack">
                <label className="field">
                  <span>Yesterday: concrete result</span>
                  <textarea
                    value={fields.yesterday ?? ""}
                    onChange={(event) => updateField("yesterday", event.target.value)}
                    placeholder="What moved forward?"
                  />
                </label>
                <label className="field">
                  <span>Today: priority and outcome</span>
                  <textarea
                    value={fields.today ?? ""}
                    onChange={(event) => updateField("today", event.target.value)}
                    placeholder="What will be true by the end of today?"
                  />
                </label>
                <label className="field">
                  <span>Blocker / support</span>
                  <textarea
                    value={fields.blocker ?? ""}
                    onChange={(event) => updateField("blocker", event.target.value)}
                    placeholder="What do you need, from whom and by when?"
                  />
                </label>
              </div>
            ) : null}
            {type === "meeting" ? (
              <div className="form-grid">
                <label className="field field-full">
                  <span>Meeting title</span>
                  <input
                    value={fields.meetingTitle ?? ""}
                    onChange={(event) => updateField("meetingTitle", event.target.value)}
                    placeholder="Q3 launch decision"
                  />
                </label>
                <label className="field field-full">
                  <span>Objective</span>
                  <textarea
                    value={fields.objective ?? ""}
                    onChange={(event) => updateField("objective", event.target.value)}
                    placeholder="What decision or alignment must exist at the end?"
                  />
                </label>
                {["questionOne", "questionTwo", "questionThree"].map((key, index) => (
                  <label className="field field-full" key={key}>
                    <span>Key question {index + 1}</span>
                    <input
                      value={fields[key] ?? ""}
                      onChange={(event) => updateField(key, event.target.value)}
                      placeholder="What must be answered?"
                    />
                  </label>
                ))}
              </div>
            ) : null}
            {type === "presentation" ? (
              <div className="form-stack">
                {(
                  [
                    ["presentationTitle", "Title", "A clear topic"],
                    ["hook", "Opening hook", "Create attention or tension"],
                    ["context", "Context", "What situation makes this matter now?"],
                    ["insight", "Key insight", "What should the audience understand?"],
                    ["evidence", "Evidence", "What proves it?"],
                    ["recommendation", "Recommendation", "What should happen?"],
                    ["takeaway", "Final takeaway", "What should be remembered tomorrow?"],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <label className="field" key={key}>
                    <span>{label}</span>
                    {key === "presentationTitle" ? (
                      <input
                        value={fields[key] ?? ""}
                        onChange={(event) => updateField(key, event.target.value)}
                        placeholder={placeholder}
                      />
                    ) : (
                      <textarea
                        value={fields[key] ?? ""}
                        onChange={(event) => updateField(key, event.target.value)}
                        placeholder={placeholder}
                      />
                    )}
                  </label>
                ))}
              </div>
            ) : null}
          </Card>

          <Card className="draft-editor">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Editable English output</p>
                <h2>Make it sound like you</h2>
              </div>
              <div className="editor-actions">
                <button
                  className="button button-secondary button-compact"
                  onClick={() => void copy(content)}
                >
                  {copied ? <Check size={14} /> : <Clipboard size={14} />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <Button loading={save.isPending} onClick={() => save.mutate()}>
                  <Save size={15} /> Save
                </Button>
              </div>
            </div>
            <label className="field">
              <span>Draft title</span>
              <input value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <textarea
              className="work-output"
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
            <div className="output-footer">
              <span>{content.split(/\s+/).filter(Boolean).length} words</span>
              <span>{draftId ? "Saved draft loaded" : "New draft · save to persist"}</span>
            </div>
          </Card>
        </section>

        <aside className="work-side">
          <Card>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Reusable language</p>
                <h2>Phrase bank</h2>
              </div>
              <Sparkles size={18} />
            </div>
            <div className="phrase-bank">
              {phraseBank.map((group) => (
                <div key={group.category}>
                  <strong>{group.category}</strong>
                  {group.phrases.map((phrase) => (
                    <button key={phrase} onClick={() => void copy(phrase)}>
                      <span>{phrase}</span>
                      <Clipboard size={13} />
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Saved workspace</p>
                <h2>Your drafts</h2>
              </div>
              <FileText size={18} />
            </div>
            {drafts.isLoading ? (
              <Skeleton height={180} />
            ) : drafts.data?.drafts.length ? (
              <div className="saved-drafts">
                {drafts.data.drafts.map((draft) => (
                  <div key={draft.id}>
                    <button onClick={() => loadDraft(draft)}>
                      <span className="draft-type">{draft.draftType}</span>
                      <strong>{draft.title}</strong>
                      <small>{new Date(draft.updatedAt).toLocaleDateString("en")}</small>
                    </button>
                    <button
                      className="icon-button"
                      onClick={() => remove.mutate(draft.id)}
                      aria-label={`Delete ${draft.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FileText />}
                title="No saved drafts"
                description="The first saved output will appear here."
              />
            )}
          </Card>
          <Card className="method-card">
            <Sparkles size={18} />
            <h3>Senior communication rule</h3>
            <p>
              Do not make the reader infer the purpose, decision or owner. Put each one in explicit
              language.
            </p>
            <span className="text-link">
              Context → request → ownership <ArrowRight size={14} />
            </span>
          </Card>
        </aside>
      </div>
    </div>
  );
}
