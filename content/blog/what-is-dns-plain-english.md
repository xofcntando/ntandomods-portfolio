---
title: What is DNS? A plain-English guide for business owners
date: 2026-12-10
summary: DNS is the phonebook of the internet. Here is what it does, why it breaks websites, and what to check when something goes wrong.
---
When someone types your business name into a browser, the internet does not understand words. It understands numbers called IP addresses. **DNS** (the Domain Name System) is the phonebook that turns `yourbusiness.com` into the number of the server that holds your website.

## The records you will actually meet

You do not need to know every record type. These four cover almost everything:

- **A record** points your domain to a server's IP address. This is how `yourbusiness.com` finds your website.
- **CNAME record** points one name to another name. For example, `www` can point to your main domain.
- **MX record** says which mail server receives email for your domain. Get this wrong and email stops arriving.
- **TXT record** holds text used to prove things, such as that you own the domain or that an email server is allowed to send for you.

## Why websites "disappear" after a change

DNS changes are not instant. Servers around the world remember (cache) old answers for a while, set by a value called **TTL**. After you change a record, some people see the new site and some still see the old one for minutes or up to a day. This is normal, not a fault.

## A quick checklist when something breaks

1. Is the domain still paid for? Expired domains stop working.
2. Is the A record pointing at the right server?
3. Did someone change the nameservers at the registrar?
4. Did you only just make the change? Wait, then test again.

If you would rather not touch any of this, that is what we do. Ntandomods registers your domain and sets up the DNS for **$30 a year**, including the records for your website and email.
