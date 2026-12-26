(defpackage :lem-webview/gtk
  (:use :cl)
  (:documentation "Integration with the GTK window that the webview uses on Linux.")
  (:export :report-super-as-meta))
(in-package :lem-webview/gtk)

;;; WebKitGTK sets the metaKey of a DOM key event from the Meta modifier of
;;; the GDK event, and ignores Super: Super+j would arrive in the page as a
;;; plain "j".  Other browsers report Super as metaKey.  So Meta is added to
;;; the events with Super before the web view gets them.
;;;
;;; The page could instead remember whether Super is down, but the key can be
;;; released while another window has the focus, and would then seem stuck.

#+(and unix (not darwin))
(progn

(defconstant +gdk-super-mask+ (ash 1 26))
(defconstant +gdk-meta-mask+ (ash 1 28))

;; The start of the GdkEventKey of GTK 3.
(cffi:defcstruct gdk-event-key
  (type :int)
  (window :pointer)
  (send-event :int8)
  (time :uint32)
  (state :uint32))

(defun add-meta-to-super (state)
  "Return the GDK modifier STATE, with Meta if it has Super."
  (if (logtest +gdk-super-mask+ state)
      (logior +gdk-meta-mask+ state)
      state))

;; gboolean (*)(GtkWidget *window, GdkEventKey *event, gpointer data)
(cffi:defcallback %report-super-as-meta :int
    ((window :pointer) (event :pointer) (data :pointer))
  (declare (ignore window data))
  (cffi:with-foreign-slots ((state) event (:struct gdk-event-key))
    (setf state (add-meta-to-super state)))
  ;; FALSE: the window goes on to pass the event to the web view.
  0)

(defun report-super-as-meta (window)
  "Make the web view in WINDOW, a pointer to a GtkWindow, report Super as metaKey.
Must be called on the main thread. Does nothing if WINDOW is null or is not
of GTK 3: GTK 4 has neither these signals nor events that can be changed."
  (unless (or (cffi:null-pointer-p window)
              (/= 3 (cffi:foreign-funcall "gtk_get_major_version" :uint)))
    (dolist (signal '("key-press-event" "key-release-event"))
      (cffi:foreign-funcall "g_signal_connect_data"
                            :pointer window
                            :string signal
                            :pointer (cffi:callback %report-super-as-meta)
                            :pointer (cffi:null-pointer)
                            :pointer (cffi:null-pointer)
                            :int 0
                            :ulong))))

) ; end #+(and unix (not darwin)) progn

#-(and unix (not darwin))
(defun report-super-as-meta (window)
  "No-op: only WebKitGTK does not report Super as metaKey."
  (declare (ignore window))
  nil)
