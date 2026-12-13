type Address = `${string}@${string}`;

interface Attachment {
  filename: string;
  content: string | Uint8Array;
  contentType?: string;
}

class Email {
  constructor(
    readonly from: Address,
    readonly to: readonly Address[],
    readonly subject: string,
    readonly text: string | undefined,
    readonly html: string | undefined,
    readonly cc: readonly Address[],
    readonly bcc: readonly Address[],
    readonly replyTo: Address | undefined,
    readonly attachments: readonly Attachment[],
  ) {}
}

// ── Steps: each one only exposes the next valid move ──
interface NeedsFrom {
  from(addr: Address): NeedsTo;
}
interface NeedsTo {
  to(...addrs: [Address, ...Address[]]): NeedsSubject;
} // ≥ 1 recipient
interface NeedsSubject {
  subject(s: string): NeedsBody;
}
interface NeedsBody {
  text(body: string): Ready;
  html(body: string, textFallback?: string): Ready;
}
interface Ready {
  cc(...addrs: Address[]): Ready;
  bcc(...addrs: Address[]): Ready;
  replyTo(addr: Address): Ready;
  attach(a: Attachment): Ready;
  build(): Email;
}

const MAX_RECIPIENTS = 50;
const MAX_ATTACH_BYTES = 25 * 1024 * 1024;

class EmailBuilder
  implements NeedsFrom, NeedsTo, NeedsSubject, NeedsBody, Ready
{
  #from = "" as Address;
  #to: Address[] = [];
  #subject = "";
  #text?: string;
  #html?: string;
  #cc: Address[] = [];
  #bcc: Address[] = [];
  #replyTo?: Address;
  #attachments: Attachment[] = [];

  private constructor() {}
  static create(): NeedsFrom {
    return new EmailBuilder();
  }

  from(addr: Address) {
    this.#from = addr;
    return this;
  }
  to(...addrs: [Address, ...Address[]]) {
    this.#to = addrs;
    return this;
  }
  subject(s: string) {
    this.#subject = s;
    return this;
  }
  text(body: string) {
    this.#text = body;
    return this;
  }
  html(body: string, textFallback?: string) {
    this.#html = body;
    this.#text = textFallback;
    return this;
  }
  cc(...addrs: Address[]) {
    this.#cc.push(...addrs);
    return this;
  }
  bcc(...addrs: Address[]) {
    this.#bcc.push(...addrs);
    return this;
  }
  replyTo(addr: Address) {
    this.#replyTo = addr;
    return this;
  }
  attach(a: Attachment) {
    this.#attachments.push(a);
    return this;
  }

  build() {
    // Header injection: a newline in the subject could smuggle in extra headers
    if (/[\r\n]/.test(this.#subject))
      throw new Error("subject must not contain newlines");

    const recipients = [...this.#to, ...this.#cc, ...this.#bcc];
    if (recipients.length > MAX_RECIPIENTS)
      throw new Error(`max ${MAX_RECIPIENTS} recipients`);

    const size = this.#attachments.reduce(
      (n, a) =>
        n +
        (typeof a.content === "string"
          ? Buffer.byteLength(a.content)
          : a.content.byteLength),
      0,
    );
    if (size > MAX_ATTACH_BYTES) throw new Error("attachments exceed 25 MB");

    return new Email(
      this.#from,
      [...this.#to],
      this.#subject,
      this.#text,
      this.#html,
      [...this.#cc],
      [...this.#bcc],
      this.#replyTo,
      [...this.#attachments],
    );
  }
}

const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // "%PDF" in ASCII

const invoice = EmailBuilder.create()
  .from("billing@forge.dev")
  .to("client@acme.com")
  .subject("Invoice #1042")
  .html("<h1>Thanks!</h1><p>Invoice attached.</p>", "Thanks! Invoice attached.")
  .bcc("archive@forge.dev")
  .attach({
    filename: "invoice-1042.pdf",
    content: pdfBytes,
    contentType: "application/pdf",
  })
  .build();

console.log(invoice);
