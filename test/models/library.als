open books
var lone sig LentBook in Book {}
pred oneBookIsLent { always some LentBook }
pred lentBookHasBorrower { always LentBook = borrower.Reader }
