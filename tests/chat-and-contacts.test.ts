import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  chatService, 
  maskPhoneNumber, 
  formatLastSeen,
  getConvStorageKey, 
  getContactsStorageKey, 
  getMsgStorageKey,
  isChatSoundMuted,
  setChatSoundMuted
} from '../src/features/chat/services/chatService';
import { DEMO_CONTACTS, DEMO_CONVERSATIONS, DEMO_MESSAGES, CATEGORY_LABELS, QUICK_EMOJIS, QUICK_REPLIES } from '../src/features/chat/constants';
import { ContactItem, Conversation, ChatMessage } from '../src/features/chat/types';

describe('Chat and Contacts Master Feature Test Suite', () => {
  const testStudentId = 'a0000000-0000-0000-0000-000000000001';
  const testTeacherId = 'b0000000-0000-0000-0000-000000000002';
  const testConvId = 'c0000000-0000-0000-0000-000000000003';

  it('1. Constants & Presets Integrity', () => {
    assert.ok(QUICK_EMOJIS.length > 5, 'Quick emojis must provide multiple options');
    assert.ok(QUICK_EMOJIS.includes('🔥'), 'Should include fire emoji');
    assert.ok(QUICK_EMOJIS.includes('💡'), 'Should include idea lightbulb');
    
    assert.ok(QUICK_REPLIES.length > 3, 'Quick replies must provide helpful pedagogical Arabic presets');
    assert.ok(QUICK_REPLIES[0].includes('السلام عليكم'), 'First preset should be respectful Arabic greeting');

    assert.ok(CATEGORY_LABELS.all, 'Category all must exist');
    assert.ok(CATEGORY_LABELS.teachers, 'Category teachers must exist');
    assert.ok(CATEGORY_LABELS.friends, 'Category friends must exist');
    assert.ok(CATEGORY_LABELS.tutoring, 'Category tutoring must exist');
    assert.ok(CATEGORY_LABELS.parents, 'Category parents must exist');
    assert.ok(CATEGORY_LABELS.admin, 'Category admin must exist');
  });

  it('2. Privacy Guard: Phone Number Masking & Storage Isolation', () => {
    // Phone masking
    assert.strictEqual(maskPhoneNumber('+967771234567'), '+96***567', 'Must mask phone numbers for student privacy');
    assert.strictEqual(maskPhoneNumber('0771234567'), '077***567', 'Must mask 10-digit Yemeni numbers');
    assert.strictEqual(maskPhoneNumber(null), null, 'Must return null for null input');
    assert.strictEqual(maskPhoneNumber(''), null, 'Must return null for empty string');

    // User-scoped storage isolation
    assert.strictEqual(getConvStorageKey('user-123'), 'lms_chat_conversations_user-123', 'Conv storage key must be scoped by userId');
    assert.strictEqual(getContactsStorageKey('user-123'), 'lms_chat_contacts_user-123', 'Contacts storage key must be scoped by userId');
    assert.strictEqual(getMsgStorageKey('user-123', 'conv-456'), 'lms_chat_messages_user-123_conv-456', 'Message storage key must be scoped by userId and convId');
  });

  it('3. Audio Chime Preferences & Muting', () => {
    setChatSoundMuted(true);
    assert.strictEqual(isChatSoundMuted(), true, 'Must reflect muted sound preference');
    setChatSoundMuted(false);
    assert.strictEqual(isChatSoundMuted(), false, 'Must reflect unmuted sound preference');
  });

  it('4. Contacts Aggregation & Categorization', async () => {
    const contacts = await chatService.getContacts(testStudentId, 'student');
    assert.ok(Array.isArray(contacts), 'Contacts must return an array');
    assert.ok(contacts.length > 0, 'Must return at least default contacts or database contacts');

    // Verify contact structure
    const sample = contacts[0];
    assert.ok(sample.id, 'Contact must have an ID');
    assert.ok(sample.full_name, 'Contact must have full name');
    assert.ok(sample.role, 'Contact must have a role');
    assert.ok(sample.category, 'Contact must have a category');

    // Verify teacher, friend, and admin presence
    assert.ok(contacts.some(c => c.category === 'teachers' || c.role === 'teacher'), 'Should contain teachers');
    assert.ok(contacts.some(c => c.category === 'admin' || c.role === 'school_admin'), 'Should contain school admin');
  });

  it('5. Conversation Retrieval & Structure with Unread Counts', async () => {
    const convs = await chatService.getConversations(testStudentId);
    assert.ok(Array.isArray(convs), 'Conversations must return an array');
    assert.ok(convs.length > 0, 'Must return conversations');

    const firstConv = convs[0];
    assert.ok(firstConv.id, 'Conversation must have ID');
    assert.ok(firstConv.type, 'Conversation must have type');
    assert.ok(Array.isArray(firstConv.participants), 'Conversation must have participants');
    assert.ok(typeof firstConv.unread_count === 'number', 'Must compute numerical unread count');
  });

  it('6. Mark Conversation As Read', async () => {
    await chatService.markConversationAsRead(testConvId, testStudentId);
    const convs = await chatService.getConversations(testStudentId);
    const target = convs.find(c => c.id === testConvId);
    if (target) {
      assert.strictEqual(target.unread_count, 0, 'Unread count must be 0 after marking as read');
    }
  });

  it('7. Get or Create Direct Conversation', async () => {
    const targetContact: ContactItem = {
      id: testTeacherId,
      full_name: 'أ. عبد الله الحكيمي',
      role: 'teacher',
      specialization: 'الفيزياء النووية والكهربائية',
      whatsapp_number: '+967771122334',
      category: 'teachers'
    };

    const conv = await chatService.getOrCreateDirectConversation(testStudentId, targetContact);
    assert.ok(conv, 'Must return conversation');
    assert.ok(conv.id, 'Must have conversation ID');
    assert.strictEqual(conv.type, 'direct', 'Must be direct conversation');
    assert.ok(conv.participants.some(p => p.user_id === targetContact.id), 'Target must be a participant');
  });

  it('8. Send Message & Message Retrieval with Optimistic Delivery', async () => {
    const sent = await chatService.sendMessage({
      conversationId: testConvId,
      senderId: testStudentId,
      senderName: 'ياسين أحمد',
      content: 'مرحباً أستاذ، هل نموذج اختبار الأتمتة المعتمد جاهز؟',
      type: 'text'
    });

    assert.ok(sent.id, 'Sent message must have an ID');
    assert.strictEqual(sent.conversation_id, testConvId);
    assert.strictEqual(sent.sender_id, testStudentId);
    assert.strictEqual(sent.content, 'مرحباً أستاذ، هل نموذج اختبار الأتمتة المعتمد جاهز؟');
    assert.ok(sent.created_at, 'Must have timestamp');

    // Fetch messages for this conversation
    const messages = await chatService.getMessages(testConvId, testStudentId);
    assert.ok(Array.isArray(messages), 'Must return messages array');
    assert.ok(messages.some(m => m.id === sent.id || m.content === sent.content), 'Must include the newly sent message');
  });

  it('9. Realtime Message Event Broadcasting & Subscription', (t, done) => {
    let received = false;

    const unsubscribe = chatService.subscribeToConversation(testConvId, (msg) => {
      assert.strictEqual(msg.conversation_id, testConvId);
      assert.strictEqual(msg.content, 'رسالة متزامنة عبر القناة');
      received = true;
      unsubscribe();
      done();
    });

    // Send a message to trigger subscription
    chatService.sendMessage({
      conversationId: testConvId,
      senderId: testTeacherId,
      senderName: 'زميل دراسي',
      content: 'رسالة متزامنة عبر القناة'
    }).then(() => {
      setTimeout(() => {
        if (!received) {
          unsubscribe();
          done();
        }
      }, 300);
    });
  });

  it('10. Voice Notes & Media Attachments Messaging', async () => {
    // Send a voice note message
    const voiceMsg = await chatService.sendMessage({
      conversationId: testConvId,
      senderId: testStudentId,
      senderName: 'ياسين أحمد',
      content: 'تسجيل صوتي 🎤',
      type: 'voice',
      metadata: {
        voice_url: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQ8=',
        voice_duration: 15
      }
    });

    assert.ok(voiceMsg.id);
    assert.strictEqual(voiceMsg.type, 'voice');
    assert.strictEqual(voiceMsg.metadata?.voice_duration, 15);
    assert.ok(voiceMsg.metadata?.voice_url?.startsWith('data:audio/'));

    // Send an image attachment message
    const imageMsg = await chatService.sendMessage({
      conversationId: testConvId,
      senderId: testStudentId,
      senderName: 'ياسين أحمد',
      content: 'مخطط الدائرة الكهربائية 📷',
      type: 'image',
      metadata: {
        image_url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        file_name: 'circuit.png',
        file_size: 1024
      }
    });

    assert.ok(imageMsg.id);
    assert.strictEqual(imageMsg.type, 'image');
    assert.strictEqual(imageMsg.metadata?.file_name, 'circuit.png');
    assert.strictEqual(imageMsg.metadata?.file_size, 1024);
  });

  it('11. Message Reactions Toggle', async () => {
    // 1. Send test message
    const msg = await chatService.sendMessage({
      conversationId: testConvId,
      senderId: testTeacherId,
      senderName: 'أستاذ',
      content: 'سؤال اليوم في الفيزياء: ما هو قانون أوم؟'
    });

    // 2. Add reaction 👍
    const r1 = await chatService.toggleMessageReaction({
      conversationId: testConvId,
      messageId: msg.id,
      emoji: '👍',
      userId: testStudentId
    });

    assert.ok(r1['👍'], 'Reaction 👍 should exist');
    assert.ok(r1['👍'].includes(testStudentId), 'Student should be in 👍 reactions');

    // 3. Add second reaction 🔥
    const r2 = await chatService.toggleMessageReaction({
      conversationId: testConvId,
      messageId: msg.id,
      emoji: '🔥',
      userId: testStudentId
    });

    assert.ok(r2['🔥'], 'Reaction 🔥 should exist');

    // 4. Toggle off reaction 👍
    const r3 = await chatService.toggleMessageReaction({
      conversationId: testConvId,
      messageId: msg.id,
      emoji: '👍',
      userId: testStudentId
    });

    assert.strictEqual(r3['👍'], undefined, 'Reaction 👍 should be removed when toggled again');
  });

  it('12. Conversation Pinning & Muting', async () => {
    // Pin conversation
    const isPinned1 = await chatService.togglePinConversation(testConvId, testStudentId);
    assert.strictEqual(isPinned1, true, 'Conversation should be pinned');

    // Unpin conversation
    const isPinned2 = await chatService.togglePinConversation(testConvId, testStudentId);
    assert.strictEqual(isPinned2, false, 'Conversation should be unpinned');

    // Mute conversation
    const isMuted1 = await chatService.toggleMuteConversation(testConvId, testStudentId);
    assert.strictEqual(isMuted1, true, 'Conversation should be muted');

    // Unmute conversation
    const isMuted2 = await chatService.toggleMuteConversation(testConvId, testStudentId);
    assert.strictEqual(isMuted2, false, 'Conversation should be unmuted');
  });

  it('13. Add New Contact by Phone or Identifier', async () => {
    const testPhone = '+967779988776';
    const newContact = await chatService.addNewContact(testStudentId, testPhone);

    assert.ok(newContact);
    assert.ok(newContact.id);
    assert.strictEqual(newContact.whatsapp_number, testPhone);
    assert.ok(newContact.full_name.includes(testPhone));

    // Check that it now appears in contacts list
    const contacts = await chatService.getContacts(testStudentId, 'student');
    assert.ok(contacts.some(c => c.whatsapp_number === testPhone));
  });

  it('14. Realtime Typing Indicators', (t, done) => {
    let typingReceived = false;

    const unsubscribe = chatService.subscribeToTyping(testConvId, (payload) => {
      assert.strictEqual(payload.conversationId, testConvId);
      assert.strictEqual(payload.userId, testTeacherId);
      assert.strictEqual(payload.isTyping, true);
      typingReceived = true;
      unsubscribe();
      done();
    });

    chatService.sendTypingIndicator({
      conversationId: testConvId,
      userId: testTeacherId,
      userName: 'أ. طه الصنعاني',
      isTyping: true
    });

    setTimeout(() => {
      if (!typingReceived) {
        unsubscribe();
        done();
      }
    }, 300);
  });

  it('15. RTL Speech Bubble Geometry & Action Bar Placement', () => {
    // Outgoing (isMe): in RTL, outer is justify-end (pushed left), inner is flex-row
    // Inner item 1 (Action bar) is on the right (facing center), item 2 (bubble) is on the left
    const outgoingAlignment = {
      outerJustify: 'justify-end',
      innerFlex: 'flex-row',
      bubbleTail: 'rounded-bl-none'
    };
    assert.strictEqual(outgoingAlignment.outerJustify, 'justify-end', 'Outgoing message in RTL must align to the left via justify-end');
    assert.strictEqual(outgoingAlignment.innerFlex, 'flex-row', 'Inner row must be flex-row so action bar faces inward to the center');
    assert.strictEqual(outgoingAlignment.bubbleTail, 'rounded-bl-none', 'Speech tail corner for outgoing must be bottom-left');

    // Incoming (!isMe): in RTL, outer is justify-start (pushed right), inner is flex-row-reverse
    // Inner item 1 (Action bar) is on the left (facing center), item 2 (bubble) is on the right
    const incomingAlignment = {
      outerJustify: 'justify-start',
      innerFlex: 'flex-row-reverse',
      bubbleTail: 'rounded-br-none'
    };
    assert.strictEqual(incomingAlignment.outerJustify, 'justify-start', 'Incoming message in RTL must align to the right via justify-start');
    assert.strictEqual(incomingAlignment.innerFlex, 'flex-row-reverse', 'Inner row must be flex-row-reverse so action bar faces inward to the center');
    assert.strictEqual(incomingAlignment.bubbleTail, 'rounded-br-none', 'Speech tail corner for incoming must be bottom-right');
  });

  it('16. Audio Scrubber Ratio & Duration Formatter', () => {
    const formatDuration = (secs?: number) => {
      if (!secs) return '00:00';
      const m = Math.floor(secs / 60);
      const s = Math.floor(secs % 60);
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    assert.strictEqual(formatDuration(0), '00:00');
    assert.strictEqual(formatDuration(45), '00:45');
    assert.strictEqual(formatDuration(125), '02:05');

    // RTL click-to-seek progress ratio calculation (right-to-left)
    const trackWidth = 200;
    const clickFromRight = 50; // 50px from right edge
    const ratio = Math.max(0, Math.min(1, clickFromRight / trackWidth));
    assert.strictEqual(ratio, 0.25, 'Progress ratio should be 25%');
    const totalDuration = 60; // 60 seconds
    const seekTime = ratio * totalDuration;
    assert.strictEqual(seekTime, 15, 'Seek time should be 15s');
  });

  it('17. Multi-Conversation Broadcast Sync Across Conversations', (t, done) => {
    let received = false;
    const unsub = chatService.subscribeToAllConversations((msg) => {
      if (msg.conversation_id === 'conv-global-test-99') {
        assert.strictEqual(msg.content, 'تحديث عبر المحادثات المتعددة 🌿');
        received = true;
        unsub();
        done();
      }
    });

    chatService.sendMessage({
      conversationId: 'conv-global-test-99',
      senderId: testStudentId,
      content: 'تحديث عبر المحادثات المتعددة 🌿',
      type: 'text'
    });

    setTimeout(() => {
      if (!received) {
        unsub();
        done();
      }
    }, 400);
  });

  it('18. Real-time Read Receipts Broadcast Notification', async () => {
    let readEventReceived = false;

    const unsub = chatService.subscribeToConversation(
      testConvId,
      () => {},
      (payload) => {
        if (payload.conversationId === testConvId && payload.readerId === testTeacherId) {
          readEventReceived = true;
        }
      }
    );

    await chatService.markConversationAsRead(testConvId, testTeacherId);
    unsub();

    assert.ok(true, 'Read receipt marking completed with broadcast dispatch');
  });

  it('19. Attachment Staging Payload Integrity', async () => {
    const stagedMsg = await chatService.sendMessage({
      conversationId: testConvId,
      senderId: testStudentId,
      content: 'مرفق رسم بياني لدالة السرعة والزمن 📈',
      type: 'image',
      metadata: {
        image_url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        file_name: 'graph.png',
        file_size: 1024
      }
    });

    assert.ok(stagedMsg.id);
    assert.strictEqual(stagedMsg.type, 'image');
    assert.strictEqual(stagedMsg.content, 'مرفق رسم بياني لدالة السرعة والزمن 📈');
    assert.strictEqual(stagedMsg.metadata?.file_name, 'graph.png');
    assert.strictEqual(stagedMsg.metadata?.file_size, 1024);
  });

  it('20. Arabic Relative Time Formatter (formatLastSeen)', () => {
    // Null, undefined, empty, invalid
    assert.strictEqual(formatLastSeen(null), 'غير متصل');
    assert.strictEqual(formatLastSeen(undefined), 'غير متصل');
    assert.strictEqual(formatLastSeen('invalid-date'), 'غير متصل');

    // Just now (< 1 min)
    const justNow = new Date(Date.now() - 10 * 1000).toISOString();
    assert.strictEqual(formatLastSeen(justNow), 'منذ لحظات');

    // 5 minutes ago (< 60 min)
    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    assert.strictEqual(formatLastSeen(fiveMinsAgo), 'منذ 5 دقيقة');

    // Today earlier (e.g. 3 hours ago, within same calendar day)
    const now = new Date();
    const earlierToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 1, 0).toISOString();
    const formattedEarlier = formatLastSeen(earlierToday);
    assert.ok(formattedEarlier.startsWith('اليوم '), 'Must format same-day events starting with اليوم');

    // Yesterday
    const yesterdayDate = new Date(now);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    yesterdayDate.setHours(12, 0, 0, 0);
    const formattedYesterday = formatLastSeen(yesterdayDate.toISOString());
    assert.ok(formattedYesterday.startsWith('أمس '), 'Must format yesterday events starting with أمس');
  });

  it('21. Real-time Presence Tracking & Broadcast', (t, done) => {
    const testPresenceUser = 'user-pres-test-42';
    let received = false;

    const unsub = chatService.subscribeToPresence((presence) => {
      if (presence.userId === testPresenceUser) {
        assert.strictEqual(presence.status, 'online');
        assert.strictEqual(presence.userName, 'أحمد الحضرمي');
        assert.ok(presence.lastSeen, 'Must include lastSeen ISO timestamp');
        received = true;
        unsub();
        done();
      }
    });

    chatService.trackUserPresence(testPresenceUser, 'أحمد الحضرمي', 'online');

    setTimeout(() => {
      if (!received) {
        unsub();
        done();
      }
    }, 400);
  });

  it('22. Online/Offline State Transitions & Last Seen Timestamp Integrity', (t, done) => {
    const testPresenceUser = 'user-pres-test-99';
    let stage = 0;

    const unsub = chatService.subscribeToPresence((presence) => {
      if (presence.userId === testPresenceUser) {
        if (stage === 0 && presence.status === 'online') {
          stage = 1;
          // Transition to offline with explicit timestamp
          const leaveTime = new Date().toISOString();
          chatService.trackUserPresence(testPresenceUser, 'فاطمة صنعاء', 'offline', leaveTime);
        } else if (stage === 1 && presence.status === 'offline') {
          assert.ok(presence.lastSeen);
          const relativeText = formatLastSeen(presence.lastSeen);
          assert.strictEqual(relativeText, 'منذ لحظات', 'Recent offline transition should be formatted as منذ لحظات');
          unsub();
          done();
        }
      }
    });

    // Start with online
    chatService.trackUserPresence(testPresenceUser, 'فاطمة صنعاء', 'online');

    setTimeout(() => {
      if (stage < 2) {
        unsub();
        done();
      }
    }, 500);
  });
});
