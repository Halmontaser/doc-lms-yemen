// LMS Yemen: useContacts Hook
import { useState, useEffect, useMemo, useCallback } from 'react';
import { ContactItem, ContactFilterCategory } from '../types';
import { chatService } from '../services/chatService';
import { useAuth } from '../../../context/AuthContext';

export function useContacts() {
  const { user, profile } = useAuth();
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ContactFilterCategory>('all');

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await chatService.getContacts(user?.id, profile?.role);
      setContacts(data);
    } finally {
      setLoading(false);
    }
  }, [user?.id, profile?.role]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  // Live Online Status Subscription for Contacts
  useEffect(() => {
    const unsubPresence = chatService.subscribeToPresence((presence) => {
      setContacts(prev => prev.map(c => {
        if (c.id === presence.userId) {
          return {
            ...c,
            is_online: presence.status === 'online',
            last_seen: presence.lastSeen || c.last_seen
          };
        }
        return c;
      }));
    });

    return () => {
      unsubPresence();
    };
  }, []);

  // Live category counters for filter pills
  const categoryCounts = useMemo(() => {
    const counts: Record<ContactFilterCategory, number> = {
      all: contacts.length,
      teachers: 0,
      friends: 0,
      tutoring: 0,
      parents: 0,
      admin: 0
    };
    contacts.forEach(c => {
      if (counts[c.category] !== undefined) {
        counts[c.category]++;
      }
    });
    return counts;
  }, [contacts]);

  const filteredContacts = useMemo(() => {
    let list = contacts;

    // Filter by Category
    if (selectedCategory !== 'all') {
      list = list.filter(c => c.category === selectedCategory);
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(c => 
        c.full_name.toLowerCase().includes(q) ||
        (c.specialization && c.specialization.toLowerCase().includes(q)) ||
        (c.grade && c.grade.toLowerCase().includes(q)) ||
        (c.school_name && c.school_name.toLowerCase().includes(q))
      );
    }

    return list;
  }, [contacts, selectedCategory, searchQuery]);

  const handleAddContact = async (query: string): Promise<ContactItem> => {
    const newContact = await chatService.addNewContact(user?.id || 'me', query);
    setContacts(prev => [newContact, ...prev.filter(c => c.id !== newContact.id)]);
    return newContact;
  };

  return {
    contacts: filteredContacts,
    allContactsCount: contacts.length,
    categoryCounts,
    loading,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    refreshContacts: fetchContacts,
    handleAddContact
  };
}
