// What the journal steers by: other people's work.
//
// These are not posts and are never shown as posts. Nothing of the work itself
// is kept here, not a line of it: an entry is a pointer to where the work is
// published, and the page links out.
//
//   id      what a post writes in its front matter: `steers: [fisher-why-k]`
//   author  who wrote it
//   title   what it is called
//   year    when it was first published
//   where   what kind of thing it is and where it appeared, in a few words
//   url     the public page (an archived copy where the original is gone or
//           has changed hands), or '' when none has been confirmed
//   about   one neutral sentence saying what the work is. No praise and no
//           first person: it is a description, not anybody's opinion of it.
//
// To add one, add an entry. Its star appears in the sky on the roof, and a
// post steers by it by naming its id.
export const STEERING = [
  {
    id: 'land-dark-enlightenment',
    author: 'Nick Land',
    title: 'The Dark Enlightenment',
    year: 2012,
    where: 'Essay series',
    // The Internet Archive's copy of the page the series was collected on, as
    // it stood in June 2014. The live site at that address is now a mirror
    // that carries gambling adverts, so the link goes to the archive instead.
    url: 'https://web.archive.org/web/20140605095701/http://www.thedarkenlightenment.com/the-dark-enlightenment-by-nick-land/',
    about:
      'An essay published online in installments, arguing against democracy and egalitarianism; the neoreactionary movement is also known by its title.',
  },
  {
    id: 'fisher-why-k',
    author: 'Mark Fisher',
    title: 'Why K?',
    year: 2005,
    where: 'Post on the blog k-punk',
    url: 'https://k-punk.org/why-k/',
    about: 'A post on why its author started the blog, and where the k in its name comes from.',
  },
];
