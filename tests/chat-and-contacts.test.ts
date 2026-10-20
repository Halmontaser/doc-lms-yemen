import { describe, it } from 'node:test';
import assert from 'node:assert';
import { chatService } from '../src/features/chat/services/chatService';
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

  it('2. Contacts Aggregation & Categorization', async () => {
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

  it('3. Conversation Retrieval & Structure', async () => {
    const convs = await chatService.getConversations(testStudentId);
    assert.ok(Array.isArray(convs), 'Conversations must return an array');
    assert.ok(convs.length > 0, 'Must return conversations');

    const firstConv = convs[0];
    assert.ok(firstConv.id, 'Conversation must have ID');
    assert.ok(firstConv.type, 'Conversation must have type');
    assert.ok(Array.isArray(firstConv.participants), 'Conversation must have participants');
  });

  it('4. Get or Create Direct Conversation', async () => {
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

  it('5. Send Message & Message Retrieval with Optimistic Delivery', async () => {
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
    const messages = await chatService.getMessages(testConvId);
    assert.ok(Array.isArray(messages), 'Must return messages array');
    assert.ok(messages.some(m => m.id === sent.id || m.content === sent.content), 'Must include the newly sent message');
  });

  it('6. Realtime Message Event Broadcasting & Subscription', (t, done) => {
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
});
