export const guides = [
  {
    path: "/mac-prompt-manager",
    title: "AI prompt manager for the Mac menu bar",
    description:
      "Find a saved prompt with Control + Option + P, copy it into a desktop chat, and decide whether to enable local suggestions.",
    slug: "project-handoff",
    sections: [
      [
        "Set up the menu bar",
        "Cuebit runs on Apple silicon with macOS 14 or later. Sign in on the web, open Settings and download the Mac app. Move it to Applications and launch it. Choose Pair in web Settings, then open the cube menu and choose Paste pairing key under the three dots.",
      ],
      [
        "Pick up yesterday’s work",
        "Save the project handoff template in a private library named Work. At the end of the day, press Control + Option + P, search for handoff and use the copy icon. Paste into your chat, replace the work log placeholder with your notes and review before sending.",
      ],
      [
        "Do I need Accessibility access?",
        "You can search and copy without it. To match a draft in ChatGPT, Claude, Gemini or Perplexity, turn on Desktop suggestions and grant Accessibility access. Open the panel from the chat and choose Relevance to rank prompts using the messages the app makes available. Some apps expose only the draft.",
      ],
    ],
  },
  {
    path: "/chrome-prompt-extension",
    title: "Prompt storage for Chrome and Comet",
    description:
      "Save a prompt from the browser side panel, organize it in a private library and use the same template in a second browser.",
    slug: "concise-follow-up",
    sections: [
      [
        "Pair each browser",
        "Follow the downloads page to install the extension. In your web library, open Settings and generate a pairing key. Paste it into the extension. If you also use Comet, repeat with a fresh key for that browser and the same account.",
      ],
      [
        "Save the instruction you keep retyping",
        "Open the toolbar cube or press Option + Shift + P on Mac or Alt + Shift + P on Windows. Select Add, give the follow-up template a searchable title and choose Save private prompt. Keep the thread placeholder so the actual correspondence stays out of the template.",
      ],
      [
        "Which sort should I use?",
        "Choose Recent for a prompt you just used. Choose Relevance if you remember the discussion better than the title. Use the library filter to narrow the list, then hover over a result and copy it. Paste into a draft and fill in any placeholders before sending.",
      ],
    ],
  },
  {
    path: "/automatic-prompt-suggestions",
    title: "Automatic prompt suggestions as you type",
    description:
      "See how Cuebit matches your draft with saved prompts locally, what makes the cube glow and how to switch suggestions off.",
    slug: "meeting-action-items",
    sections: [
      [
        "Try a match",
        "Save the action list template with the title “Meeting notes to action items”. Open a supported browser chat and type “Turn my meeting notes into action items with owners and deadlines”. The combination of phrases gives Cuebit more to work with than “meeting” alone.",
      ],
      [
        "Choose what happens next",
        "When the cube glows, click it to see up to three matches. Click a title to append it to the draft, or copy it to leave the draft untouched. Escape closes the bubble. You decide when to send. If nothing matches, open the side panel and search by title.",
      ],
      [
        "What leaves my device?",
        "Cuebit matches text on your device. Your saved prompts and usage sync with your account. The chat service still handles its own editor. Turn off Show the suggestion cube on AI sites in extension Settings to stop browser suggestions. Desktop suggestions are a separate opt-in.",
      ],
    ],
  },
  {
    path: "/save-prompts-chatgpt-claude",
    title: "Save and reuse prompts across ChatGPT and Claude",
    description:
      "Use one editing template in both chat apps and compare the answers against the same example without sharing your chat history between them.",
    slug: "edit-without-changing-tone",
    sections: [
      [
        "Keep the instruction separate",
        "Copy the editing template below. In Cuebit, choose New prompt, paste the text and save it as Private. Keep the draft variable intact. That lets you reuse the editing rules without saving each new paragraph as part of the template.",
      ],
      [
        "Try the same input twice",
        "In the web library, fill the draft field with “Hey Lee, I might have the quote Friday, if the vendor gets back to me.” Copy the preview into a new ChatGPT chat and a new Claude chat. Review each before sending. Each chat receives only what you choose to paste and send.",
      ],
      [
        "Compare the edits",
        "Check whether each answer keeps the greeting, the uncertain Friday date and the vendor condition. An edit that promises a Friday delivery changes the meaning. Add the exact constraint that failed to your saved prompt and test again.",
      ],
    ],
  },
  {
    path: "/prompt-manager-comparison",
    title: "Choosing a prompt manager or text expander",
    description:
      "Compare Cuebit, Raycast Snippets, Text Blaze and a notes file using one everyday task, writing a follow-up after a meeting.",
    slug: "concise-follow-up",
    sections: [
      [
        "When a note is enough",
        "If you use one monthly follow-up, a pinned note with the instruction and an example may be enough. Search for it and paste the text into your chat. You maintain the master copy and replace old details by hand.",
      ],
      [
        "When you know the shortcut",
        "Raycast Snippets can expand a keyword and supports dynamic placeholders. A shortcut like ;followup is handy if you already know exactly what you want to insert. Text Blaze offers customizable templates and automation for repetitive typing. Consider it when the repeatable task is filling a standard response.",
      ],
      [
        "When you remember the task but forget the template",
        "Cuebit can suggest a saved prompt from a draft about an unresolved meeting decision. You can also rank your private library by the active conversation on supported apps. This is useful when several templates have similar titles. It requires pairing, and matching quality depends on the text available.",
      ],
      [
        "Run a five-minute comparison",
        "Save the same follow-up template in the tools you’re considering. Try to find it from a blank chat, then from a conversation with a decision pending. Count the steps, check for leftover details and decide which permissions you’re comfortable granting.",
      ],
    ],
  },
  {
    path: "/prompt-storage",
    title: "AI prompt storage for a searchable private library",
    description:
      "Save a reusable prompt in Cuebit, find it by task or library, and test changes before you use it again. Try the research template below without signing in.",
    slug: "compare-research-sources",
    sections: [
      [
        "Start with three real tasks",
        "Look back at the instructions you typed twice this week. Give each a verb and an outcome, such as “Compare two studies” or “Extract deadlines from a call”. Put them in a library named for the project or area of work. Avoid a folder for every model if the same instructions work across tools.",
      ],
      [
        "Turn a one-off request into a template",
        "In All prompts, choose New prompt and name it “Compare two studies”. Write “Compare {{study_a}} and {{study_b}}. Check whether they measure the same outcome before comparing percentages.” Choose your Research library if you have one, leave Visibility set to Private and save. Fill in the two placeholders when you need the prompt.",
      ],
      [
        "Find a prompt when you forget its title",
        "Search for “percentages” to match the text inside the prompt. If you remember using it yesterday, sort by Recently used. If you just edited the instructions, use Recently updated. Both keep the rest of your library visible.",
      ],
      [
        "Save a test case with the task",
        "Keep a short fictional example and the most important thing the answer must get right. For the comparison prompt below, one source counts renewals and the other counts trials. A useful answer spots the different denominators. Reuse that test after an edit.",
      ],
      [
        "What should stay private?",
        "Keep new prompts private and use variables for changing details. Link-only prompts are readable by anyone with the URL. If you deliberately publish to Community, use fictional examples and remove names, credentials and internal links. Review favorites and usage before deciding which templates to keep close.",
      ],
    ],
  },
];
